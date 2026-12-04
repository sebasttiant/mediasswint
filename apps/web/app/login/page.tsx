"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, LineChart, ShieldCheck, User, Users } from "lucide-react";

import { BrandLockup } from "../_components/brand/brand-mark";
import { ThemeToggle } from "../_components/theme/theme-toggle";

// NOTE: visual redesign only. Authentication behaviour is unchanged — same
// request body ({ user, password }), same endpoint, same redirect and error
// handling as before. Do not couple business logic into this component.
const BENEFITS = [
  { icon: Users, title: "Pacientes", text: "Registro y consulta rápida" },
  { icon: LineChart, title: "Medidas", text: "Histórico por fecha y evolución" },
  { icon: ShieldCheck, title: "Trazabilidad", text: "Usuarios y roles con control de acceso" },
] as const;

const FIELD_CLASS =
  "h-12 w-full rounded-xl border border-stone-300 bg-white text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 hover:border-stone-400 focus:border-brand focus:ring-4 focus:ring-brand/15";

export default function LoginPage() {
  const router = useRouter();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ user, password }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({ error: "Credenciales inválidas" }))) as {
          error?: string;
        };
        setError(payload.error ?? "No se pudo iniciar sesión");
        return;
      }

      router.replace("/patients");
      router.refresh();
    } catch {
      setError("No se pudo iniciar sesión");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#0b0b0c] p-4 sm:p-8">
      {/* Brand atmosphere: a soft red glow behind the card, no decorative noise */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand/25 blur-[120px]"
      />

      <section className="relative grid w-full max-w-[980px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] lg:grid-cols-[1.05fr_1fr]">
        {/* Brand panel */}
        <aside className="relative flex flex-col justify-between gap-12 bg-[#111113] px-8 py-10 text-white sm:px-12 sm:py-12">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand via-brand to-transparent"
          />

          <div className="flex flex-col items-start gap-6">
            <BrandLockup inverted variant="full" subtitle="Ofelia Villegas" />
            <div>
              <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight sm:text-[34px]">
                Sistema interno de
                <span className="block text-red-400">gestión de pacientes</span>
              </h1>
              <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-stone-400">
                Pacientes, medidas, entregas e historial operativo en un solo lugar.
              </p>
            </div>
          </div>

          <ul className="grid gap-3">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-[0_8px_18px_rgba(179,3,3,0.35)]">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">{title}</span>
                  <span className="block truncate text-[13px] text-stone-400">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>

        {/* Form panel */}
        <article className="flex flex-col justify-center px-8 py-10 sm:px-12 sm:py-12">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="h-px w-6 bg-brand" />
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Acceso seguro</p>
            </div>
            <ThemeToggle />
          </div>
          <h2 className="mt-3 text-[28px] font-extrabold tracking-tight text-stone-900">Iniciar sesión</h2>
          <p className="mt-2 text-[15px] text-stone-500">Ingresa con tu usuario asignado para continuar.</p>

          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="login-user" className="text-sm font-semibold text-stone-700">
                Usuario o correo
              </label>
              <div className="relative">
                <User
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  id="login-user"
                  value={user}
                  onChange={(event) => setUser(event.target.value)}
                  autoComplete="username"
                  required
                  placeholder="usuario@ilasesorias.com"
                  className={`${FIELD_CLASS} pl-11 pr-4`}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="login-password" className="text-sm font-semibold text-stone-700">
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className={`${FIELD_CLASS} pl-11 pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                <span aria-hidden="true" className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand text-[15px] font-bold text-white shadow-[0_12px_26px_-8px_rgba(179,3,3,0.55)] transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Validando…" : "Ingresar al sistema"}
            </button>
          </form>

          <p className="mt-8 text-center text-[13px] text-stone-400">
            ¿Sin acceso? Solicítalo a un administrador.
          </p>
        </article>
      </section>
    </main>
  );
}
