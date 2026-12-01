import { Prisma } from "@prisma/client";

import { getPrisma } from "./prisma";
import { getHeadSnapshotCompletionBlock } from "./head-measurement-layout";
import {
  classifyMpCompletionSnapshot,
  mergeAndValidateMpCompletionValues,
  type MpCompletionError,
} from "./mp-bermuda-completion";
import { MP_BERMUDA_TEMPLATE_CODE } from "./mp-bermuda-template";
import {
  classifyMrCompletionSnapshot,
  mergeAndValidateMrCompletionValues,
  type MrCompletionError,
} from "./mr-completion";
import { MR_TEMPLATE_CODE } from "./mr-template";
import { classifyPersistedSnapshot } from "./template-snapshot";
import { recordAudit, toAuditPayload } from "@/lib/audit-log";

export type MeasurementSessionStatus = "DRAFT" | "COMPLETED" | "VOID";

/**
 * What the persisted `templateSnapshot` Json column actually holds.
 *
 * "absent"    -> the column is null; the session never carried a snapshot.
 * "malformed" -> the column holds JSON that is NOT a usable snapshot.
 * "valid"     -> the column parsed into a TemplateSnapshot.
 *
 * These are deliberately three states, not two. Collapsing "malformed" into
 * "absent" — which is what returning a bare null did — made the malformed
 * branch unreachable through the real repository, so a stored-but-unreadable
 * snapshot surfaced as a misleading 500 instead of its intended response.
 */
export type TemplateSnapshotState = "absent" | "malformed" | "valid";

export type TemplateSnapshotField = {
  id: string;
  key: string;
  label: string;
  fieldType: "NUMBER";
  unit: string;
  isRequired: boolean;
  sortOrder: number;
  minValue: number;
  maxValue: number;
  metadata: Record<string, unknown>;
};

export type TemplateSnapshotSection = {
  title: string;
  sortOrder: number;
  fields: ReadonlyArray<TemplateSnapshotField>;
};

export type TemplateSnapshot = {
  templateId: string;
  code: string;
  name: string;
  version: number;
  description: string | null;
  sections: ReadonlyArray<TemplateSnapshotSection>;
};

export type CreateMeasurementInput = {
  patientId: string;
  templateCode: string;
  measuredAt: Date;
  notes: string | null;
  diagnosis: string | null;
  garmentType: string | null;
  compressionClass: string | null;
  productFlags: Record<string, boolean> | null;
  metadata: Record<string, unknown> | null;
};

export type UpdateMeasurementValuesInput = {
  valuesByKey: Record<string, number | null>;
  measuredAt?: Date;
  notes?: string | null;
  diagnosis?: string | null;
  garmentType?: string | null;
  compressionClass?: string | null;
  productFlags?: Record<string, boolean> | null;
  metadata?: Record<string, unknown> | null;
};

export type MeasurementSessionDetail = {
  id: string;
  patientId: string;
  templateId: string | null;
  status: MeasurementSessionStatus;
  measuredAt: Date;
  notes: string | null;
  diagnosis: string | null;
  garmentType: string | null;
  compressionClass: string | null;
  productFlags: Record<string, boolean> | null;
  metadata: Record<string, unknown> | null;
  templateSnapshot: TemplateSnapshot | null;
  /**
   * Distinguishes "no snapshot" from "unreadable snapshot". Required, so no
   * repository implementation can silently reintroduce the collapse.
   */
  templateSnapshotState: TemplateSnapshotState;
  values: Record<string, number | null>;
  createdAt: Date;
  updatedAt: Date;
};

export type MeasurementSessionSummary = {
  id: string;
  patientId: string;
  status: MeasurementSessionStatus;
  measuredAt: Date;
  garmentType: string | null;
  compressionClass: string | null;
  diagnosis: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ListMeasurementsQuery = {
  limit: number;
};

type ServiceErrorCode =
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "TEMPLATE_NOT_FOUND"
  // The session HAS a persisted template snapshot, but the stored JSON does
  // not match the snapshot contract (e.g. rows written without a `sections`
  // key). Distinct from TEMPLATE_NOT_FOUND so the caller can tell "never had
  // one" apart from "has one we cannot trust".
  | "MALFORMED_TEMPLATE_SNAPSHOT"
  | "PATIENT_NOT_FOUND"
  | "UNKNOWN_KEYS"
  // The session's persisted template snapshot claims a head garment
  // (mentonera-v1 / mascara-v1) but does not carry that garment's full
  // measurement set, so finalizing it would freeze an incomplete clinical
  // record. Draft saving stays allowed; only completion is refused.
  | "INCOMPLETE_TEMPLATE_SNAPSHOT"
  | "UNKNOWN";

export type ServiceResult<T> = { ok: true; value: T } | { ok: false; error: ServiceErrorCode };

export type CreateDraftRepositoryInput = {
  patientId: string;
  templateId: string;
  measuredAt: Date;
  notes: string | null;
  diagnosis: string | null;
  garmentType: string | null;
  compressionClass: string | null;
  productFlags: Record<string, boolean> | null;
  metadata: Record<string, unknown> | null;
  templateSnapshot: TemplateSnapshot;
};

export type ReplaceValuesRepositoryInput = {
  sessionId: string;
  values: ReadonlyArray<{ fieldId: string; valueNumber: number | null }>;
};

export type UpdateContextRepositoryInput = {
  sessionId: string;
  measuredAt?: Date;
  notes?: string | null;
  diagnosis?: string | null;
  garmentType?: string | null;
  compressionClass?: string | null;
  productFlags?: Record<string, boolean> | null;
  metadata?: Record<string, unknown> | null;
};

/**
 * One atomic draft save: context and values together.
 *
 * They used to be two repository calls with two transactions. If the second
 * failed, or the session was completed concurrently between them, the API
 * reported failure while the context change had already committed — leaving new
 * context beside old values, and no audit entry describing it.
 */
export type SaveDraftRepositoryInput = {
  sessionId: string;
  /** Omitted entirely when the request carries no context change. */
  context?: Omit<UpdateContextRepositoryInput, "sessionId">;
  values: Array<{ fieldId: string; valueNumber: number | null }>;
};

export type SaveDraftAndCompleteRepositoryInput = SaveDraftRepositoryInput & {
  /**
   * Runs under the DRAFT lock, before any write, with the values persisted at
   * that moment. Returning errors refuses the completion with zero writes, so
   * the decision cannot rest on a read a concurrent save has since changed.
   */
  validatePersistedValues?: (valuesByFieldId: ReadonlyMap<string, number | null>) => MpCompletionError[] | null;
};

export type SaveDraftAndCompleteResult =
  | MarkCompletedResult
  | { status: "COMPLETION_INVALID"; errors: MpCompletionError[] };

/**
 * Create a destination draft and its copied values in ONE transaction.
 *
 * Duplication used to create the draft and then write the values in a second
 * call. A failure between them left an empty DRAFT session behind, and because
 * the UI offers a retry, every retry could strand another one.
 */
export type CreateDraftWithValuesRepositoryInput = {
  draft: CreateDraftRepositoryInput;
  values: Array<{ fieldId: string; valueNumber: number | null }>;
};

export type MarkCompletedResult =
  | { status: "COMPLETED" }
  | { status: "NOT_FOUND" }
  | { status: "INVALID_STATE" };

export type MeasurementsRepository = {
  getActiveTemplateSnapshot(code: string): Promise<TemplateSnapshot | null>;
  patientExists(patientId: string): Promise<boolean>;
  createDraft(input: CreateDraftRepositoryInput): Promise<{ id: string }>;
  getDetail(id: string): Promise<MeasurementSessionDetail | null>;
  listByPatient(patientId: string, limit: number): Promise<MeasurementSessionSummary[]>;
  replaceValues(input: ReplaceValuesRepositoryInput): Promise<{ ok: boolean; status: MeasurementSessionStatus | null }>;
  /**
   * Apply context and values in ONE transaction, re-checking DRAFT status
   * inside it so a concurrent completion cannot be half-applied.
   */
  saveDraft(input: SaveDraftRepositoryInput): Promise<{ ok: boolean; status: MeasurementSessionStatus | null }>;
  /** Atomically applies a draft save and transitions it to COMPLETED. */
  saveDraftAndComplete?(
    input: SaveDraftAndCompleteRepositoryInput,
  ): Promise<SaveDraftAndCompleteResult>;
  /** Atomic duplication: destination draft and copied values commit together. */
  createDraftWithValues(
    input: CreateDraftWithValuesRepositoryInput,
  ): Promise<{ ok: true; id: string }>;
  updateContext(input: UpdateContextRepositoryInput): Promise<{ ok: boolean; status: MeasurementSessionStatus | null }>;
  markCompleted(id: string): Promise<MarkCompletedResult>;
  reopenToDraft(id: string): Promise<{ ok: boolean; status: MeasurementSessionStatus | null }>;
};

function hasContextChanges(input: UpdateMeasurementValuesInput): boolean {
  return (
    input.measuredAt !== undefined ||
    input.notes !== undefined ||
    input.diagnosis !== undefined ||
    input.garmentType !== undefined ||
    input.compressionClass !== undefined ||
    input.productFlags !== undefined ||
    input.metadata !== undefined
  );
}

function safeErrorDetails(error: unknown): { errorName: string; errorCode: string | null } {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : null;
  return {
    errorName,
    errorCode:
      (typeof code === "string" && code.length > 0 && code.length <= 16) || typeof code === "number"
        ? String(code)
        : null,
  };
}

function logMeasurementFailure(operation: string, error: unknown, identifiers: Record<string, string>) {
  console.error(`[measurements:${operation}] failed`, { ...identifiers, ...safeErrorDetails(error) });
}

function indexFieldsByKey(snapshot: TemplateSnapshot): Map<string, TemplateSnapshotField> {
  const map = new Map<string, TemplateSnapshotField>();
  for (const section of snapshot.sections) {
    for (const field of section.fields) {
      map.set(field.key, field);
    }
  }
  return map;
}

export async function createDraftMeasurement(
  input: CreateMeasurementInput,
  repository: MeasurementsRepository,
): Promise<ServiceResult<{ id: string; templateSnapshot: TemplateSnapshot }>> {
  try {
    const exists = await repository.patientExists(input.patientId);
    if (!exists) return { ok: false, error: "PATIENT_NOT_FOUND" };

    const snapshot = await repository.getActiveTemplateSnapshot(input.templateCode);
    if (!snapshot) return { ok: false, error: "TEMPLATE_NOT_FOUND" };

    const created = await repository.createDraft({
      patientId: input.patientId,
      templateId: snapshot.templateId,
      measuredAt: input.measuredAt,
      notes: input.notes,
      diagnosis: input.diagnosis,
      garmentType: input.garmentType,
      compressionClass: input.compressionClass,
      productFlags: input.productFlags,
      metadata: input.metadata,
      templateSnapshot: snapshot,
    });

    await recordAudit({
      action: "CREATE",
      entityType: "MeasurementSession",
      entityId: created.id,
      diff: { after: toAuditPayload({
        id: created.id,
        patientId: input.patientId,
        templateId: snapshot.templateId,
        status: "DRAFT",
        measuredAt: input.measuredAt,
        notes: input.notes,
        diagnosis: input.diagnosis,
        garmentType: input.garmentType,
        compressionClass: input.compressionClass,
        productFlags: input.productFlags,
        metadata: input.metadata,
      }) },
    });

    return { ok: true, value: { id: created.id, templateSnapshot: snapshot } };
  } catch (error) {
    logMeasurementFailure("createDraft", error, { patientId: input.patientId });
    return { ok: false, error: "UNKNOWN" };
  }
}

export async function updateMeasurementValues(
  sessionId: string,
  input: UpdateMeasurementValuesInput,
  repository: MeasurementsRepository,
): Promise<ServiceResult<{ updated: number }>> {
  try {
    const detail = await repository.getDetail(sessionId);
    if (!detail) return { ok: false, error: "NOT_FOUND" };
    if (detail.status !== "DRAFT") return { ok: false, error: "INVALID_STATE" };
    // Malformed is checked BEFORE absent: both leave templateSnapshot null, and
    // reporting an unreadable snapshot as a missing one hid the only branch that
    // can answer with an intentional, machine-readable response.
    if (detail.templateSnapshotState === "malformed") {
      console.error("[measurements:updateValues] malformed template snapshot", {
        sessionId,
        templateId: detail.templateId,
      });
      return { ok: false, error: "MALFORMED_TEMPLATE_SNAPSHOT" };
    }
    if (!detail.templateSnapshot) return { ok: false, error: "TEMPLATE_NOT_FOUND" };

    const fieldsByKey = indexFieldsByKey(detail.templateSnapshot);
    const resolved: Array<{ fieldId: string; valueNumber: number | null }> = [];

    for (const [key, value] of Object.entries(input.valuesByKey)) {
      const field = fieldsByKey.get(key);
      if (!field) {
        return { ok: false, error: "UNKNOWN_KEYS" };
      }
      resolved.push({ fieldId: field.id, valueNumber: value });
    }

    // Capture before state for audit
    const beforeValues: Record<string, number | null> = {};
    for (const [key, value] of Object.entries(detail.values)) {
      beforeValues[key] = value;
    }

    // ONE transaction: either the context change and the values both land, or
    // neither does. Splitting them let a failed value write leave committed
    // context behind, with no audit entry describing the change.
    const result = await repository.saveDraft({
      sessionId,
      ...(hasContextChanges(input)
        ? {
            context: {
              measuredAt: input.measuredAt,
              notes: input.notes,
              diagnosis: input.diagnosis,
              garmentType: input.garmentType,
              compressionClass: input.compressionClass,
              productFlags: input.productFlags,
              metadata: input.metadata,
            },
          }
        : {}),
      values: resolved,
    });
    if (!result.ok) {
      if (result.status === null) return { ok: false, error: "NOT_FOUND" };
      if (result.status !== "DRAFT") return { ok: false, error: "INVALID_STATE" };
      return { ok: false, error: "UNKNOWN" };
    }

    // Capture after state for audit
    const afterValues: Record<string, number | null> = {};
    for (const [key, value] of Object.entries(input.valuesByKey)) {
      afterValues[key] = value;
    }

    await recordAudit({
      action: "UPDATE",
      entityType: "MeasurementSession",
      entityId: sessionId,
      diff: { 
        before: toAuditPayload({
          id: sessionId,
          valuesByKey: beforeValues,
          status: detail.status,
          measuredAt: detail.measuredAt,
          notes: detail.notes,
          diagnosis: detail.diagnosis,
          garmentType: detail.garmentType,
          compressionClass: detail.compressionClass,
          productFlags: detail.productFlags,
          metadata: detail.metadata,
        }),
        after: toAuditPayload({
          id: sessionId,
          valuesByKey: afterValues,
          status: detail.status, // status doesn't change in this operation
          measuredAt: input.measuredAt ?? detail.measuredAt,
          notes: input.notes !== undefined ? input.notes : detail.notes,
          diagnosis: input.diagnosis !== undefined ? input.diagnosis : detail.diagnosis,
          garmentType: input.garmentType !== undefined ? input.garmentType : detail.garmentType,
          compressionClass: input.compressionClass !== undefined ? input.compressionClass : detail.compressionClass,
          productFlags: input.productFlags !== undefined ? input.productFlags : detail.productFlags,
          metadata: input.metadata !== undefined ? input.metadata : detail.metadata,
        })
      },
    });

    return { ok: true, value: { updated: resolved.length } };
  } catch (error) {
    logMeasurementFailure("updateValues", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

/**
 * Complete a structurally complete draft with its accompanying values/context in
 * one repository transaction. This path is deliberately separate from the
 * incomplete-snapshot refusal: that path commits a DRAFT save then returns 422.
 */
export type SaveAndCompleteMeasurementResult =
  | ServiceResult<{ id: string; status: "COMPLETED" }>
  | { ok: false; error: "MP_COMPLETION_INVALID"; errors: MpCompletionError[] }
  | { ok: false; error: "MR_COMPLETION_INVALID"; errors: MrCompletionError[] };

export async function saveAndCompleteMeasurement(
  sessionId: string,
  input: UpdateMeasurementValuesInput,
  repository: MeasurementsRepository,
): Promise<SaveAndCompleteMeasurementResult> {
  try {
    const detail = await repository.getDetail(sessionId);
    if (!detail) return { ok: false, error: "NOT_FOUND" };
    if (detail.status !== "DRAFT") return { ok: false, error: "INVALID_STATE" };
    if (detail.templateSnapshotState === "malformed") return { ok: false, error: "MALFORMED_TEMPLATE_SNAPSHOT" };
    if (!detail.templateSnapshot) return { ok: false, error: "TEMPLATE_NOT_FOUND" };
    if (detail.templateSnapshot.code === MP_BERMUDA_TEMPLATE_CODE) {
      const snapshotValidation = classifyMpCompletionSnapshot(detail.templateSnapshot);
      if (!snapshotValidation.ok) return { ok: false, error: "MP_COMPLETION_INVALID", errors: snapshotValidation.errors };
      const valuesValidation = mergeAndValidateMpCompletionValues(detail.values, input.valuesByKey);
      if (!valuesValidation.ok) return { ok: false, error: "MP_COMPLETION_INVALID", errors: valuesValidation.errors };
    }
    if (detail.templateSnapshot.code === MR_TEMPLATE_CODE) {
      const snapshotValidation = classifyMrCompletionSnapshot(detail.templateSnapshot);
      if (!snapshotValidation.ok) return { ok: false, error: "MR_COMPLETION_INVALID", errors: snapshotValidation.errors };
      const valuesValidation = mergeAndValidateMrCompletionValues(detail.values, input.valuesByKey);
      if (!valuesValidation.ok) return { ok: false, error: "MR_COMPLETION_INVALID", errors: valuesValidation.errors };
    }
    if (getHeadSnapshotCompletionBlock(detail.templateSnapshot)) {
      return { ok: false, error: "INCOMPLETE_TEMPLATE_SNAPSHOT" };
    }

    const fieldsByKey = indexFieldsByKey(detail.templateSnapshot);
    const values: Array<{ fieldId: string; valueNumber: number | null }> = [];
    for (const [key, valueNumber] of Object.entries(input.valuesByKey)) {
      const field = fieldsByKey.get(key);
      if (!field) return { ok: false, error: "UNKNOWN_KEYS" };
      values.push({ fieldId: field.id, valueNumber });
    }
    // The check above can go stale before the lock is taken; this one re-runs
    // it against the values persisted under the lock.
    const snapshotFields = detail.templateSnapshot.sections.flatMap((section) => section.fields);
    const validatePersistedValues =
      detail.templateSnapshot.code === MP_BERMUDA_TEMPLATE_CODE
        ? (valuesByFieldId: ReadonlyMap<string, number | null>) => {
            const persisted = Object.fromEntries(
              snapshotFields.map((field) => [field.key, valuesByFieldId.get(field.id) ?? null]),
            );
            const validation = mergeAndValidateMpCompletionValues(persisted, input.valuesByKey);
            return validation.ok ? null : validation.errors;
          }
        : detail.templateSnapshot.code === MR_TEMPLATE_CODE
          ? (valuesByFieldId: ReadonlyMap<string, number | null>) => {
              const persisted = Object.fromEntries(
                snapshotFields.map((field) => [field.key, valuesByFieldId.get(field.id) ?? null]),
              );
              const validation = mergeAndValidateMrCompletionValues(persisted, input.valuesByKey);
              return validation.ok ? null : validation.errors;
            }
          : undefined;
    const draft = {
      sessionId,
      ...(validatePersistedValues ? { validatePersistedValues } : {}),
      ...(hasContextChanges(input)
        ? {
            context: {
              measuredAt: input.measuredAt,
              notes: input.notes,
              diagnosis: input.diagnosis,
              garmentType: input.garmentType,
              compressionClass: input.compressionClass,
              productFlags: input.productFlags,
              metadata: input.metadata,
            },
          }
        : {}),
      values,
    };
    // Injected legacy unit-test repositories can retain the old two-method
    // protocol; production always supplies the atomic primitive below.
    const result = repository.saveDraftAndComplete
      ? await repository.saveDraftAndComplete(draft)
      : (await repository.saveDraft(draft)).ok
        ? await repository.markCompleted(sessionId)
        : { status: "INVALID_STATE" as const };
    if (result.status === "NOT_FOUND") return { ok: false, error: "NOT_FOUND" };
    if (result.status === "COMPLETION_INVALID") {
      if (detail.templateSnapshot.code === MR_TEMPLATE_CODE) {
        return { ok: false, error: "MR_COMPLETION_INVALID", errors: result.errors };
      }
      return { ok: false, error: "MP_COMPLETION_INVALID", errors: result.errors };
    }
    if (result.status !== "COMPLETED") return { ok: false, error: "INVALID_STATE" };

    await recordAudit({
      action: "UPDATE",
      entityType: "MeasurementSession",
      entityId: sessionId,
      diff: {
        before: toAuditPayload({ id: sessionId, status: "DRAFT" }),
        after: toAuditPayload({ id: sessionId, status: "COMPLETED" }),
      },
    });
    return { ok: true, value: { id: sessionId, status: "COMPLETED" } };
  } catch (error) {
    logMeasurementFailure("saveAndComplete", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

export async function duplicateCompletedMeasurement(
  sessionId: string,
  repository: MeasurementsRepository,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const detail = await repository.getDetail(sessionId);
    if (!detail) return { ok: false, error: "NOT_FOUND" };
    if (detail.status !== "COMPLETED") return { ok: false, error: "INVALID_STATE" };
    if (detail.templateSnapshotState === "malformed") {
      console.error("[measurements:duplicate] malformed template snapshot", {
        sessionId,
        templateId: detail.templateId,
      });
      return { ok: false, error: "MALFORMED_TEMPLATE_SNAPSHOT" };
    }
    if (!detail.templateId || !detail.templateSnapshot) return { ok: false, error: "TEMPLATE_NOT_FOUND" };

    // ORDER MATTERS: index the snapshot BEFORE opening any write, so a bad
    // snapshot can never strand a destination draft.
    const fieldsByKey = indexFieldsByKey(detail.templateSnapshot);
    const values: Array<{ fieldId: string; valueNumber: number | null }> = [];
    for (const [key, valueNumber] of Object.entries(detail.values)) {
      const field = fieldsByKey.get(key);
      if (field) values.push({ fieldId: field.id, valueNumber });
    }

    // ONE transaction: the destination draft and its copied values commit
    // together. Previously the draft was created first and the values written
    // in a second call, so a failure between them stranded an empty DRAFT — and
    // because the UI offers a retry, every retry could strand another one.
    const created = await repository.createDraftWithValues({
      draft: {
        patientId: detail.patientId,
        templateId: detail.templateId,
        measuredAt: detail.measuredAt,
        notes: detail.notes,
        diagnosis: detail.diagnosis,
        garmentType: detail.garmentType,
        compressionClass: detail.compressionClass,
        productFlags: detail.productFlags,
        metadata: detail.metadata,
        // The ORIGINAL snapshot is copied, not the parsed projection: parsing
        // normalizes and drops unknown extra keys, and a duplicated clinical
        // record should carry the source snapshot verbatim.
        templateSnapshot: detail.templateSnapshot,
      },
      values,
    });

    await recordAudit({
      action: "CREATE",
      entityType: "MeasurementSession",
      entityId: created.id,
      diff: { after: toAuditPayload({ id: created.id, copiedFrom: sessionId, status: "DRAFT" }) },
    });

    return { ok: true, value: { id: created.id } };
  } catch (error) {
    logMeasurementFailure("duplicate", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

/**
 * Admin-only correction path: reopen a COMPLETED session back to DRAFT so the
 * existing edit/finalize pipeline can fix a data-entry mistake. The completed
 * state is immutable by design, so this transition is explicit and audited
 * rather than mutating a COMPLETED record in place. VOID stays protected; a
 * session already in DRAFT is returned as-is (idempotent).
 */
export async function reopenMeasurementForCorrection(
  sessionId: string,
  repository: MeasurementsRepository,
): Promise<ServiceResult<{ id: string; status: "DRAFT" }>> {
  try {
    const detail = await repository.getDetail(sessionId);
    if (!detail) return { ok: false, error: "NOT_FOUND" };
    if (detail.status === "DRAFT") return { ok: true, value: { id: sessionId, status: "DRAFT" } };
    if (detail.status !== "COMPLETED") return { ok: false, error: "INVALID_STATE" };

    const result = await repository.reopenToDraft(sessionId);
    if (!result.ok) {
      if (result.status === null) return { ok: false, error: "NOT_FOUND" };
      return { ok: false, error: "INVALID_STATE" };
    }

    await recordAudit({
      action: "UPDATE",
      entityType: "MeasurementSession",
      entityId: sessionId,
      diff: {
        before: toAuditPayload({ id: sessionId, status: "COMPLETED" }),
        after: toAuditPayload({ id: sessionId, status: "DRAFT", reopenedForCorrection: true }),
      },
    });

    return { ok: true, value: { id: sessionId, status: "DRAFT" } };
  } catch (error) {
    logMeasurementFailure("reopen", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

export async function completeMeasurement(
  sessionId: string,
  repository: MeasurementsRepository,
): Promise<ServiceResult<{ id: string; status: "COMPLETED" }>> {
  try {
    // Get current state before completion
    const detailBefore = await repository.getDetail(sessionId);
    if (!detailBefore) return { ok: false, error: "NOT_FOUND" };
    if (detailBefore.status !== "DRAFT") return { ok: false, error: "INVALID_STATE" };

    // DOMAIN INVARIANT: a head-garment session whose snapshot is degraded or
    // empty must never be finalized. Enforced here, in the service, so it holds
    // for every caller — the UI's disabled button is a convenience, not the
    // guard. Uses the same pure classifier the UI derives its layout from, so
    // the two can never disagree. Non-head templates are untouched.
    const completionBlock = getHeadSnapshotCompletionBlock(detailBefore.templateSnapshot);
    if (completionBlock) {
      console.error("[measurements:completeMeasurement] refused incomplete head snapshot", {
        sessionId,
        templateCode: detailBefore.templateSnapshot?.code ?? null,
        reason: completionBlock,
      });
      return { ok: false, error: "INCOMPLETE_TEMPLATE_SNAPSHOT" };
    }

    const result = await repository.markCompleted(sessionId);
    if (result.status === "COMPLETED") {
      // Get state after completion
      const detailAfter = await repository.getDetail(sessionId);
      
      await recordAudit({
        action: "UPDATE", // Using UPDATE since we're changing status from DRAFT to COMPLETED
        entityType: "MeasurementSession",
        entityId: sessionId,
        diff: { 
          before: toAuditPayload({
            id: detailBefore.id,
            patientId: detailBefore.patientId,
            templateId: detailBefore.templateId,
            status: detailBefore.status,
            measuredAt: detailBefore.measuredAt,
            notes: detailBefore.notes,
            diagnosis: detailBefore.diagnosis,
            garmentType: detailBefore.garmentType,
            compressionClass: detailBefore.compressionClass,
            productFlags: detailBefore.productFlags,
            metadata: detailBefore.metadata,
          }),
          after: toAuditPayload({
            id: detailAfter?.id || sessionId,
            patientId: detailAfter?.patientId || "",
            templateId: detailAfter?.templateId || null,
            status: "COMPLETED",
            measuredAt: detailAfter?.measuredAt || new Date(),
            notes: detailAfter?.notes,
            diagnosis: detailAfter?.diagnosis,
            garmentType: detailAfter?.garmentType,
            compressionClass: detailAfter?.compressionClass,
            productFlags: detailAfter?.productFlags,
            metadata: detailAfter?.metadata,
          })
        },
      });

      return { ok: true, value: { id: sessionId, status: "COMPLETED" } };
    }
    if (result.status === "NOT_FOUND") return { ok: false, error: "NOT_FOUND" };
    return { ok: false, error: "INVALID_STATE" };
  } catch (error) {
    logMeasurementFailure("complete", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

export async function getMeasurement(
  sessionId: string,
  repository: MeasurementsRepository,
): Promise<ServiceResult<MeasurementSessionDetail>> {
  try {
    const detail = await repository.getDetail(sessionId);
    if (!detail) return { ok: false, error: "NOT_FOUND" };
    return { ok: true, value: detail };
  } catch (error) {
    logMeasurementFailure("get", error, { sessionId });
    return { ok: false, error: "UNKNOWN" };
  }
}

export async function listPatientMeasurements(
  patientId: string,
  query: ListMeasurementsQuery,
  repository: MeasurementsRepository,
): Promise<ServiceResult<MeasurementSessionSummary[]>> {
  try {
    const list = await repository.listByPatient(patientId, query.limit);
    return { ok: true, value: list };
  } catch (error) {
    logMeasurementFailure("list", error, { patientId });
    return { ok: false, error: "UNKNOWN" };
  }
}

function decimalToNumber(value: Prisma.Decimal | null | undefined): number {
  if (value == null) return 0;
  return Number(value.toString());
}

function nullableDecimalToNumber(value: Prisma.Decimal | null | undefined): number | null {
  if (value == null) return null;
  return Number(value.toString());
}

function jsonToRecord<T extends Record<string, unknown>>(
  value: Prisma.JsonValue | null | undefined,
): T | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return null;
  return value as T;
}

const defaultRepository: MeasurementsRepository = {
  async getActiveTemplateSnapshot(code) {
    const prisma = getPrisma();
    const template = await prisma.measurementTemplate.findUnique({
      where: { code },
      include: {
        // Only the CURRENT definition is projected into a new session's
        // snapshot. Retired rows stay in the database so history and existing
        // draft snapshots keep resolving, but a new session must never inherit
        // them — an obsolete field would make the head-garment classifier see a
        // snapshot that does not match the declared set, marking every new
        // session degraded and permanently unfinalizable.
        sections: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            fields: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });

    if (!template || !template.isActive) return null;

    return {
      templateId: template.id,
      code: template.code ?? code,
      name: template.name,
      version: template.version,
      description: template.description,
      sections: template.sections.map((section) => ({
        title: section.title,
        sortOrder: section.sortOrder,
        fields: section.fields.map((field) => ({
          id: field.id,
          key: field.key,
          label: field.label,
          fieldType: "NUMBER" as const,
          unit: field.unit ?? "cm",
          isRequired: field.isRequired,
          sortOrder: field.sortOrder,
          minValue: decimalToNumber(field.minValue),
          maxValue: decimalToNumber(field.maxValue),
          metadata: (field.metadata as Record<string, unknown> | null) ?? {},
        })),
      })),
    };
  },

  async patientExists(patientId) {
    const prisma = getPrisma();
    const found = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
    return found !== null;
  },

  async createDraft(input) {
    const prisma = getPrisma();
    const created = await prisma.measurementSession.create({
      data: {
        patientId: input.patientId,
        templateId: input.templateId,
        status: "DRAFT",
        measuredAt: input.measuredAt,
        notes: input.notes,
        diagnosis: input.diagnosis,
        garmentType: input.garmentType,
        compressionClass: input.compressionClass,
        productFlags: input.productFlags as Prisma.InputJsonValue,
        metadata: input.metadata as Prisma.InputJsonValue,
        templateSnapshot: input.templateSnapshot as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    });
    return created;
  },

  async getDetail(id) {
    const prisma = getPrisma();
    const session = await prisma.measurementSession.findUnique({
      where: { id },
      include: {
        values: { include: { field: { select: { key: true } } } },
      },
    });
    if (!session) return null;

    const valuesByKey: Record<string, number | null> = {};
    for (const value of session.values) {
      valuesByKey[value.field.key] = nullableDecimalToNumber(value.valueNumber);
    }

    return {
      id: session.id,
      patientId: session.patientId,
      templateId: session.templateId,
      status: session.status,
      measuredAt: session.measuredAt,
      notes: session.notes,
      diagnosis: session.diagnosis,
      garmentType: session.garmentType,
      compressionClass: session.compressionClass,
      productFlags: jsonToRecord<Record<string, boolean>>(session.productFlags),
      metadata: jsonToRecord<Record<string, unknown>>(session.metadata),
      // Parsed exactly ONCE, here at the boundary, and classified so callers
      // can tell "never had a snapshot" from "has one we cannot read".
      ...classifyPersistedSnapshot(session.templateSnapshot),
      values: valuesByKey,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  },

  async listByPatient(patientId, limit) {
    const prisma = getPrisma();
    const sessions = await prisma.measurementSession.findMany({
      where: { patientId },
      orderBy: { measuredAt: "desc" },
      take: limit,
    });
    return sessions.map((session) => ({
      id: session.id,
      patientId: session.patientId,
      status: session.status,
      measuredAt: session.measuredAt,
      garmentType: session.garmentType,
      compressionClass: session.compressionClass,
      diagnosis: session.diagnosis,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    }));
  },

  async replaceValues(input) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      const session = await tx.measurementSession.findUnique({
        where: { id: input.sessionId },
        select: { status: true },
      });
      if (!session) return { ok: false, status: null };
      if (session.status !== "DRAFT") return { ok: false, status: session.status };

      for (const value of input.values) {
        if (value.valueNumber === null) {
          await tx.measurementValue.deleteMany({
            where: { sessionId: input.sessionId, fieldId: value.fieldId },
          });
          continue;
        }
        await tx.measurementValue.upsert({
          where: { sessionId_fieldId: { sessionId: input.sessionId, fieldId: value.fieldId } },
          update: { valueNumber: new Prisma.Decimal(value.valueNumber) },
          create: {
            sessionId: input.sessionId,
            fieldId: value.fieldId,
            valueNumber: new Prisma.Decimal(value.valueNumber),
          },
        });
      }
      return { ok: true, status: "DRAFT" };
    });
  },

  async createDraftWithValues(input) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      const created = await tx.measurementSession.create({
        data: {
          patientId: input.draft.patientId,
          templateId: input.draft.templateId,
          status: "DRAFT",
          measuredAt: input.draft.measuredAt,
          notes: input.draft.notes,
          diagnosis: input.draft.diagnosis,
          garmentType: input.draft.garmentType,
          compressionClass: input.draft.compressionClass,
          productFlags: input.draft.productFlags as Prisma.InputJsonValue,
          metadata: input.draft.metadata as Prisma.InputJsonValue,
          templateSnapshot: input.draft.templateSnapshot as unknown as Prisma.InputJsonValue,
        },
        select: { id: true },
      });

      // Any failure here rolls the session back with it, so a failed
      // duplication can never strand an empty draft — not even across retries.
      for (const value of input.values) {
        if (value.valueNumber === null) continue;
        await tx.measurementValue.create({
          data: {
            sessionId: created.id,
            fieldId: value.fieldId,
            valueNumber: new Prisma.Decimal(value.valueNumber),
          },
        });
      }

      return { ok: true as const, id: created.id };
    });
  },

  async saveDraft(input) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      // This conditional UPDATE is both the DRAFT assertion and the row lock.
      // A plain SELECT under PostgreSQL Read Committed lets markCompleted commit
      // between observation and write; every following write here is protected
      // by the lock held until this transaction commits or rolls back.
      const locked = await tx.measurementSession.updateMany({
        where: { id: input.sessionId, status: "DRAFT" },
        data: { updatedAt: new Date() },
      });
      if (locked.count !== 1) {
        const session = await tx.measurementSession.findUnique({
          where: { id: input.sessionId },
          select: { status: true },
        });
        return { ok: false, status: session?.status ?? null };
      }

      if (input.context) {
        const context = input.context;
        await tx.measurementSession.update({
          where: { id: input.sessionId },
          data: {
            ...(context.measuredAt !== undefined ? { measuredAt: context.measuredAt } : {}),
            ...(context.notes !== undefined ? { notes: context.notes } : {}),
            ...(context.diagnosis !== undefined ? { diagnosis: context.diagnosis } : {}),
            ...(context.garmentType !== undefined ? { garmentType: context.garmentType } : {}),
            ...(context.compressionClass !== undefined
              ? { compressionClass: context.compressionClass }
              : {}),
            ...(context.productFlags !== undefined
              ? { productFlags: context.productFlags as Prisma.InputJsonValue }
              : {}),
            ...(context.metadata !== undefined
              ? { metadata: context.metadata as Prisma.InputJsonValue }
              : {}),
          },
        });
      }

      for (const value of input.values) {
        if (value.valueNumber === null) {
          await tx.measurementValue.deleteMany({
            where: { sessionId: input.sessionId, fieldId: value.fieldId },
          });
          continue;
        }
        await tx.measurementValue.upsert({
          where: { sessionId_fieldId: { sessionId: input.sessionId, fieldId: value.fieldId } },
          update: { valueNumber: new Prisma.Decimal(value.valueNumber) },
          create: {
            sessionId: input.sessionId,
            fieldId: value.fieldId,
            valueNumber: new Prisma.Decimal(value.valueNumber),
          },
        });
      }

      return { ok: true, status: "DRAFT" as MeasurementSessionStatus };
    });
  },

  async saveDraftAndComplete(input) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      // Acquire the same conditional DRAFT lock as saveDraft before ANY
      // context/value write. A concurrent completion either happens first and
      // makes this return INVALID_STATE, or waits and observes COMPLETED later.
      const locked = await tx.measurementSession.updateMany({
        where: { id: input.sessionId, status: "DRAFT" },
        data: { updatedAt: new Date() },
      });
      if (locked.count !== 1) {
        const session = await tx.measurementSession.findUnique({
          where: { id: input.sessionId },
          select: { status: true },
        });
        return session ? { status: "INVALID_STATE" as const } : { status: "NOT_FOUND" as const };
      }

      if (input.validatePersistedValues) {
        // saveDraft takes the same lock before writing values, so no draft save
        // can change these rows between this read and the commit.
        const persisted = await tx.measurementValue.findMany({
          where: { sessionId: input.sessionId },
          select: { fieldId: true, valueNumber: true },
        });
        const errors = input.validatePersistedValues(
          new Map(persisted.map((value) => [value.fieldId, nullableDecimalToNumber(value.valueNumber)])),
        );
        if (errors) return { status: "COMPLETION_INVALID" as const, errors };
      }

      if (input.context) {
        const context = input.context;
        await tx.measurementSession.update({
          where: { id: input.sessionId },
          data: {
            ...(context.measuredAt !== undefined ? { measuredAt: context.measuredAt } : {}),
            ...(context.notes !== undefined ? { notes: context.notes } : {}),
            ...(context.diagnosis !== undefined ? { diagnosis: context.diagnosis } : {}),
            ...(context.garmentType !== undefined ? { garmentType: context.garmentType } : {}),
            ...(context.compressionClass !== undefined ? { compressionClass: context.compressionClass } : {}),
            ...(context.productFlags !== undefined ? { productFlags: context.productFlags as Prisma.InputJsonValue } : {}),
            ...(context.metadata !== undefined ? { metadata: context.metadata as Prisma.InputJsonValue } : {}),
          },
        });
      }
      for (const value of input.values) {
        if (value.valueNumber === null) {
          await tx.measurementValue.deleteMany({ where: { sessionId: input.sessionId, fieldId: value.fieldId } });
        } else {
          await tx.measurementValue.upsert({
            where: { sessionId_fieldId: { sessionId: input.sessionId, fieldId: value.fieldId } },
            update: { valueNumber: new Prisma.Decimal(value.valueNumber) },
            create: { sessionId: input.sessionId, fieldId: value.fieldId, valueNumber: new Prisma.Decimal(value.valueNumber) },
          });
        }
      }
      const completed = await tx.measurementSession.updateMany({
        where: { id: input.sessionId, status: "DRAFT" },
        data: { status: "COMPLETED" },
      });
      return completed.count === 1 ? { status: "COMPLETED" as const } : { status: "INVALID_STATE" as const };
    });
  },

  async updateContext(input) {
    const prisma = getPrisma();
    const data: Prisma.MeasurementSessionUpdateInput = {};
    if (input.measuredAt !== undefined) data.measuredAt = input.measuredAt;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.diagnosis !== undefined) data.diagnosis = input.diagnosis;
    if (input.garmentType !== undefined) data.garmentType = input.garmentType;
    if (input.compressionClass !== undefined) data.compressionClass = input.compressionClass;
    if (input.productFlags !== undefined) data.productFlags = input.productFlags as Prisma.InputJsonValue;
    if (input.metadata !== undefined) data.metadata = input.metadata as Prisma.InputJsonValue;

    return prisma.$transaction(async (tx) => {
      const session = await tx.measurementSession.findUnique({
        where: { id: input.sessionId },
        select: { status: true },
      });
      if (!session) return { ok: false, status: null };
      if (session.status !== "DRAFT") return { ok: false, status: session.status };

      await tx.measurementSession.update({
        where: { id: input.sessionId },
        data,
      });
      return { ok: true, status: "DRAFT" };
    });
  },

  async markCompleted(id) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      const completed = await tx.measurementSession.updateMany({
        where: { id, status: "DRAFT" },
        data: { status: "COMPLETED" },
      });
      if (completed.count === 1) return { status: "COMPLETED" } as const;
      const session = await tx.measurementSession.findUnique({ where: { id }, select: { id: true } });
      return session ? { status: "INVALID_STATE" } as const : { status: "NOT_FOUND" } as const;
    });
  },

  async reopenToDraft(id) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      const session = await tx.measurementSession.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!session) return { ok: false, status: null };
      // Only a COMPLETED session can be reopened; DRAFT needs no change and VOID
      // must never become editable.
      if (session.status !== "COMPLETED") return { ok: false, status: session.status };

      await tx.measurementSession.update({
        where: { id },
        data: { status: "DRAFT" },
      });
      return { ok: true, status: "DRAFT" };
    });
  },
};

export function getDefaultMeasurementsRepository(): MeasurementsRepository {
  return defaultRepository;
}
