"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";

import { createUserAction } from "./actions";
import { CreateUserFields } from "./create-user-fields";
import { INITIAL_CREATE_USER_STATE } from "./create-user-state";

/**
 * Full-page create-user console for /admin/users/new.
 */
export function CreateUserForm() {
  const [state, formAction, isPending] = useActionState(createUserAction, INITIAL_CREATE_USER_STATE);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Administración</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Invitar usuario</h1>
          <p className="mt-1 text-sm text-slate-500">Perfil, datos y acceso en un solo formulario.</p>
        </div>
        <Link
          href="/admin/users"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Volver al directorio
        </Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <UserPlus size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Nueva cuenta</h2>
            <p className="text-sm text-slate-500">Solo lo marcado en Acceso tendrá permisos.</p>
          </div>
        </div>
        <form action={formAction} aria-label="Crear usuario" className="px-6 py-6">
          <CreateUserFields state={state} isPending={isPending} />
        </form>
      </section>
    </div>
  );
}

export default CreateUserForm;
