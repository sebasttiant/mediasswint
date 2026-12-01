import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "link";
type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 focus-visible:ring-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "rounded-full bg-brand text-white shadow-[0_10px_24px_rgba(179,3,3,0.28)] hover:bg-brand-strong hover:shadow-[0_12px_28px_rgba(143,2,2,0.32)]",
  secondary:
    "rounded-full border border-slate-200/90 bg-white text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:shadow-md",
  ghost:
    "rounded-full bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 hover:ring-white/25",
  link: "rounded-md text-brand hover:underline underline-offset-4",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-base",
};

function classesFor(variant: ButtonVariant, size: ButtonSize, className?: string) {
  return cn(BASE, VARIANT[variant], variant !== "link" && SIZE[size], className);
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

type ButtonAsLink = CommonProps & { href: string };
type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };

export function Button(props: ButtonAsLink | ButtonAsButton) {
  if (props.href !== undefined) {
    const { variant = "link", size = "md", className, children, href } = props;
    return (
      <Link href={href} className={classesFor(variant, size, className)}>
        {children}
      </Link>
    );
  }

  const { variant = "secondary", size = "md", className, children, ...rest } = props;
  return (
    <button className={classesFor(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}
