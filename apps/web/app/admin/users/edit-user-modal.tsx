"use client";

import { useActionState, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, Lock, ShieldCheck, User } from "lucide-react";

import { Modal } from "../../_components/ui/modal";
import { Badge } from "../../_components/ui/badge";

import {
  setUserActiveAction,
  updateUserFullNameAction,
  updateUserPasswordAction,
  updateUserRoleAction,
} from "./actions";
import { INITIAL_USER_ACTION_STATE, type UserActionState } from "./user-actions-core";
import { roleBadgeVariant, statusBadgeVariant, type UsersRow } from "./users-view";
import { UserAccessForm } from "./user-access-form";

function Feedback({ state }: { state: UserActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
        isError ? "text-red-600" : "text-emerald-600"
      }`}
    >
      {isError ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
      <span>{state.message}</span>
    </p>
  );
}

const LABEL_CLASS = "block text-xs font-semibold uppercase tracking-wide text-slate-600";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-brand/40 focus:ring-2 focus:ring-brand/10 disabled:opacity-60";
const SUBMIT_CLASS =
  "inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";
const ROLE_HELP_TEXT =
  "Administrador total puede gestionar usuarios, auditoría y el panel administrativo. Staff operativo puede trabajar con pacientes, mediciones, operaciones y caja, sin gestionar usuarios.";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * Single edit module for a user. Sections keep name, password, role/access and
 * status readable in one scrollable dialog. Every action re-checks ADMIN
 * authorization server-side. Existing passwords are never prefilled; leaving
 * the password fields empty means "do not change".
 */
export function EditUserModal({
  user,
  isCurrentUser,
  onClose,
}: {
  user: UsersRow | null;
  isCurrentUser: boolean;
  onClose: () => void;
}) {
  const [nameState, nameAction, namePending] = useActionState(
    updateUserFullNameAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateUserPasswordAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [roleState, roleAction, rolePending] = useActionState(
    updateUserRoleAction,
    INITIAL_USER_ACTION_STATE,
  );
  const [activeState, activeAction, activePending] = useActionState(
    setUserActiveAction,
    INITIAL_USER_ACTION_STATE,
  );

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  const displayName = user?.fullName ?? user?.email ?? "";
  const passwordReady =
    password.length >= 8 && passwordConfirm.length >= 8 && password === passwordConfirm;

  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      title="Editar usuario"
      eyebrow={isCurrentUser ? "Tu cuenta" : "Gestión de acceso"}
      description={user?.email}
      className="max-w-4xl"
    >
      {user ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={roleBadgeVariant(user.role)}>
              {user.role === "ADMIN" ? "Administrador total" : "Staff operativo"}
            </Badge>
            <Badge variant={statusBadgeVariant(user.isActive)}>{user.statusLabel}</Badge>
            {isCurrentUser ? (
              <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-brand">
                Vos
              </span>
            ) : null}
          </div>

          <Section title="Datos" description="Nombre visible en el panel.">
            <form action={nameAction} aria-label={`Editar nombre de ${displayName}`} className="space-y-1.5">
              <input type="hidden" name="userId" value={user.id} />
              <label htmlFor="edit-user-fullName" className={LABEL_CLASS}>
                Nombre completo
              </label>
              <div className="relative">
                <User
                  size={16}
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
                />
              </div>
              <div className="pt-2">
                <button type="submit" disabled={namePending} className={SUBMIT_CLASS}>
                  {namePending ? "Guardando…" : "Guardar nombre"}
                </button>
              </div>
              <Feedback state={nameState} />
            </form>
          </Section>

          <Section
            title="Contraseña"
            description="Dejá los campos vacíos para no cambiarla. Mínimo 8 caracteres."
          >
            <form
              action={passwordAction}
              aria-label={`Cambiar contraseña de ${displayName}`}
              className="space-y-3"
              onSubmit={() => {
                // Clear local fields after a successful submit path starts; the
                // server response still drives Feedback. Reset happens on next open
                // via remount when `user` changes.
              }}
            >
              <input type="hidden" name="userId" value={user.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="edit-user-password" className={LABEL_CLASS}>
                    Nueva contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-user-password"
                      name="password"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-user-password-confirm" className={LABEL_CLASS}>
                    Confirmar contraseña
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-user-password-confirm"
                      name="passwordConfirm"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Repetí la contraseña"
                      value={passwordConfirm}
                      onChange={(event) => setPasswordConfirm(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              {passwordConfirm.length > 0 && password !== passwordConfirm ? (
                <p role="alert" className="text-xs font-medium text-red-600">
                  Las contraseñas no coinciden.
                </p>
              ) : null}
              <div className="pt-1">
                <button type="submit" disabled={passwordPending || !passwordReady} className={SUBMIT_CLASS}>
                  {passwordPending ? "Actualizando…" : "Cambiar contraseña"}
                </button>
              </div>
              <Feedback state={passwordState} />
            </form>
          </Section>

          <Section title="Rol" description={ROLE_HELP_TEXT}>
            <form action={roleAction} aria-label={`Cambiar rol de ${displayName}`} className="space-y-1.5">
              <input type="hidden" name="userId" value={user.id} />
              <label htmlFor="edit-user-role" className={LABEL_CLASS}>
                Rol de acceso
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <ShieldCheck
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <select
                    id="edit-user-role"
                    name="role"
                    defaultValue={user.role}
                    disabled={rolePending}
                    className={INPUT_CLASS}
                  >
                    <option value="STAFF">Staff operativo</option>
                    <option value="ADMIN">Administrador total</option>
                  </select>
                </div>
                <button type="submit" disabled={rolePending} className={SUBMIT_CLASS}>
                  {rolePending ? "Guardando…" : "Guardar rol"}
                </button>
              </div>
              <Feedback state={roleState} />
            </form>
          </Section>

          <Section title="Perfil y módulos" description="Elegí un perfil sugerido o ajustá módulos y permisos.">
            <UserAccessForm user={user} displayName={displayName} />
          </Section>

          <Section title="Estado de la cuenta">
            <form action={activeAction} aria-label={`Cambiar estado de ${displayName}`} className="space-y-1.5">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="isActive" value={String(!user.isActive)} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">
                  {user.isActive ? "La cuenta puede iniciar sesión." : "La cuenta está deshabilitada."}
                </p>
                <button
                  type="submit"
                  disabled={activePending}
                  className={`inline-flex h-10 items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${
                    user.isActive
                      ? "border-red-200 text-red-600 hover:bg-red-50"
                      : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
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
    </Modal>
  );
}

export default EditUserModal;
