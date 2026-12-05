"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, Lock, User } from "lucide-react";

import { suggestAccessProfileId, type AccessProfileId } from "@/lib/access/profiles";

import { AdminDrawer } from "../../_components/ui/admin-drawer";
import { Badge } from "../../_components/ui/badge";

import {
  applyUserProfileAction,
  setUserActiveAction,
  updateUserFullNameAction,
  updateUserPasswordAction,
} from "./actions";
import { ProfilePicker } from "./profile-picker";
import { UserAccessForm } from "./user-access-form";
import { INITIAL_USER_ACTION_STATE, type UserActionState } from "./user-actions-core";
import {
  profileBadgeVariant,
  profileLabelForRow,
  statusBadgeVariant,
  type UsersRow,
} from "./users-view";

function Feedback({ state }: { state: UserActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`mt-2 flex items-center gap-1.5 text-sm font-medium ${
        isError ? "text-red-600" : "text-emerald-600"
      }`}
    >
      {isError ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
      <span>{state.message}</span>
    </p>
  );
}

const LABEL_CLASS = "block text-sm font-medium text-slate-600";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-brand/40 focus:ring-2 focus:ring-brand/10 disabled:opacity-60";
const SUBMIT_CLASS =
  "inline-flex h-10 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(179,3,3,0.22)] transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {children}
    </section>
  );
}

function initialProfile(user: UsersRow | null): AccessProfileId {
  if (!user) return "edicion";
  return (
    suggestAccessProfileId({
      role: user.role,
      modules: user.accessModules,
      permissions: user.accessPermissions,
    }) ?? "edicion"
  );
}

export function EditUserModal({
  user,
  isCurrentUser,
  onClose,
}: {
  user: UsersRow | null;
  isCurrentUser: boolean;
  onClose: () => void;
}) {
  const profileFormRef = useRef<HTMLFormElement>(null);

  const [nameState, nameAction, namePending] = useActionState(
    updateUserFullNameAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateUserPasswordAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [profileState, profileAction, profilePending] = useActionState(
    applyUserProfileAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [activeState, activeAction, activePending] = useActionState(
    setUserActiveAction,
    INITIAL_USER_ACTION_STATE,
  );

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [profileId, setProfileId] = useState<AccessProfileId>(() => initialProfile(user));

  const displayName = user?.fullName ?? user?.email ?? "";
  const passwordReady =
    password.length >= 8 && passwordConfirm.length >= 8 && password === passwordConfirm;

  function selectProfile(id: AccessProfileId) {
    setProfileId(id);
    queueMicrotask(() => profileFormRef.current?.requestSubmit());
  }

  return (
    <AdminDrawer
      open={user !== null}
      onClose={onClose}
      title={displayName || "Editar"}
      description={user?.email}
      size="lg"
    >
      {user ? (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={profileBadgeVariant(user)}>{profileLabelForRow(user)}</Badge>
            <Badge variant={statusBadgeVariant(user.isActive)}>{user.statusLabel}</Badge>
            {isCurrentUser ? <Badge variant="info">Vos</Badge> : null}
          </div>

          <Section title="Perfil">
            <form
              ref={profileFormRef}
              action={profileAction}
              aria-label={`Perfil de ${displayName}`}
              className="space-y-2"
            >
              <input type="hidden" name="userId" value={user.id} />
              <ProfilePicker
                value={profileId}
                onChange={selectProfile}
                disabled={profilePending}
              />
              <Feedback state={profileState} />
            </form>
          </Section>

          {user.role === "STAFF" && profileId !== "admin" ? (
            <Section title="Menú">
              <UserAccessForm user={user} displayName={displayName} />
            </Section>
          ) : null}

          <Section title="Nombre">
            <form action={nameAction} aria-label={`Editar nombre de ${displayName}`} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <div className="relative">
                <User
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="edit-user-fullName"
                  name="fullName"
                  type="text"
                  required
                  maxLength={120}
                  autoComplete="name"
                  defaultValue={user.fullName ?? ""}
                  className={INPUT_CLASS}
                  aria-label="Nombre"
                />
              </div>
              <button type="submit" disabled={namePending} className={SUBMIT_CLASS}>
                {namePending ? "…" : "Guardar"}
              </button>
              <Feedback state={nameState} />
            </form>
          </Section>

          <Section title="Contraseña">
            <form action={passwordAction} aria-label={`Cambiar contraseña de ${displayName}`} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="edit-user-password" className={LABEL_CLASS}>
                    Nueva
                  </label>
                  <div className="relative">
                    <Lock
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-user-password"
                      name="password"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Nueva"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-user-password-confirm" className={LABEL_CLASS}>
                    Confirmar
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-user-password-confirm"
                      name="passwordConfirm"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Repetí"
                      value={passwordConfirm}
                      onChange={(event) => setPasswordConfirm(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              {passwordConfirm.length > 0 && password !== passwordConfirm ? (
                <p role="alert" className="text-sm font-medium text-red-600">
                  No coinciden
                </p>
              ) : null}
              <button type="submit" disabled={passwordPending || !passwordReady} className={SUBMIT_CLASS}>
                {passwordPending ? "…" : "Cambiar"}
              </button>
              <Feedback state={passwordState} />
            </form>
          </Section>

          <Section title="Estado">
            <form action={activeAction} aria-label={`Cambiar estado de ${displayName}`}>
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="isActive" value={String(!user.isActive)} />
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${user.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
                    aria-hidden="true"
                  />
                  {user.isActive ? "Activo" : "Inactivo"}
                </span>
                <button
                  type="submit"
                  disabled={activePending}
                  className={`inline-flex h-9 items-center justify-center rounded-full border px-4 text-sm font-semibold transition disabled:opacity-60 ${
                    user.isActive
                      ? "border-red-200 bg-white text-red-600 hover:bg-red-50"
                      : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                  }`}
                >
                  {user.isActive ? "Desactivar" : "Activar"}
                </button>
              </div>
              <Feedback state={activeState} />
            </form>
          </Section>
        </div>
      ) : null}
    </AdminDrawer>
  );
}

export default EditUserModal;
