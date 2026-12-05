"use client";

import { useActionState, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, Lock, User } from "lucide-react";

import { AdminDrawer } from "../../_components/ui/admin-drawer";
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

const LABEL_CLASS = "block text-xs font-semibold uppercase tracking-wide text-slate-500";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-brand/40 focus:ring-2 focus:ring-brand/10 disabled:opacity-60";
const SUBMIT_CLASS =
  "inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-slate-100 pb-6 last:border-b-0 last:pb-0">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Edit user in a full-height admin drawer: identity, password, role, access and
 * status with room to breathe. Server Actions still re-check ADMIN.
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
  const [role, setRole] = useState<"STAFF" | "ADMIN">(user?.role ?? "STAFF");

  const displayName = user?.fullName ?? user?.email ?? "";
  const passwordReady =
    password.length >= 8 && passwordConfirm.length >= 8 && password === passwordConfirm;

  return (
    <AdminDrawer
      open={user !== null}
      onClose={onClose}
      title={displayName || "Editar usuario"}
      eyebrow={isCurrentUser ? "Tu cuenta" : "Usuarios"}
      description={user?.email}
      size="lg"
    >
      {user ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={roleBadgeVariant(user.role)}>
              {user.role === "ADMIN" ? "Admin" : "Staff"}
            </Badge>
            <Badge variant={statusBadgeVariant(user.isActive)}>{user.statusLabel}</Badge>
            {isCurrentUser ? <Badge variant="info">Vos</Badge> : null}
          </div>

          <Section title="Datos">
            <form action={nameAction} aria-label={`Editar nombre de ${displayName}`} className="space-y-3">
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
              <button type="submit" disabled={namePending} className={SUBMIT_CLASS}>
                {namePending ? "Guardando…" : "Guardar nombre"}
              </button>
              <Feedback state={nameState} />
            </form>
          </Section>

          <Section title="Contraseña">
            <form action={passwordAction} aria-label={`Cambiar contraseña de ${displayName}`} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <p className="text-sm text-slate-500">Vacío = no cambiar. Mínimo 8 caracteres.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="edit-user-password" className={LABEL_CLASS}>
                    Nueva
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
                      placeholder="Nueva contraseña"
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
                      placeholder="Repetí"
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
              <button type="submit" disabled={passwordPending || !passwordReady} className={SUBMIT_CLASS}>
                {passwordPending ? "Actualizando…" : "Cambiar contraseña"}
              </button>
              <Feedback state={passwordState} />
            </form>
          </Section>

          <Section title="Tipo de cuenta">
            <form action={roleAction} aria-label={`Cambiar rol de ${displayName}`} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="role" value={role} />
              <div
                role="radiogroup"
                aria-label="Tipo de cuenta"
                className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
              >
                {(
                  [
                    { value: "STAFF" as const, label: "Staff" },
                    { value: "ADMIN" as const, label: "Admin" },
                  ] as const
                ).map((option) => {
                  const active = role === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={rolePending}
                      onClick={() => setRole(option.value)}
                      className={`rounded-lg px-3 py-2.5 text-center text-sm font-bold transition-colors ${
                        active
                          ? "bg-white text-brand shadow-sm ring-1 ring-brand/20"
                          : "text-slate-600 hover:bg-white/70"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-sm text-slate-500">
                {role === "ADMIN"
                  ? "Control total: usuarios, auditoría y todos los módulos."
                  : "Staff: solo los módulos y acciones que marques abajo."}
              </p>
              <button type="submit" disabled={rolePending} className={SUBMIT_CLASS}>
                {rolePending ? "Guardando…" : "Guardar tipo"}
              </button>
              <Feedback state={roleState} />
            </form>
          </Section>

          {user.role === "STAFF" || role === "STAFF" ? (
            <Section title="Acceso">
              <UserAccessForm user={user} displayName={displayName} />
            </Section>
          ) : null}

          <Section title="Estado">
            <form action={activeAction} aria-label={`Cambiar estado de ${displayName}`} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="isActive" value={String(!user.isActive)} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">
                  {user.isActive ? "Puede iniciar sesión." : "Cuenta deshabilitada."}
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
    </AdminDrawer>
  );
}

export default EditUserModal;
