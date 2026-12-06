"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { createUserAction } from "./actions";
import { CreateUserFields } from "./create-user-fields";
import { INITIAL_CREATE_USER_STATE } from "./create-user-state";

export function CreateUserForm() {
  const [state, formAction, isPending] = useActionState(createUserAction, INITIAL_CREATE_USER_STATE);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Nuevo usuario</h1>
        <Link
          href="/admin/users"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Volver
        </Link>
      </div>

      <section className="rounded-[1.35rem] bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
        <form action={formAction} aria-label="Crear usuario">
          <CreateUserFields state={state} isPending={isPending} />
        </form>
      </section>
    </div>
  );
}

export default CreateUserForm;
