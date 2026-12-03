import { cn } from "../ui/cn";

/**
 * Official Medias elásticas logo only — the real brand file, no invented mark.
 */
export function BrandLockup({
  className,
  subtitle = "Ofelia Villegas",
  inverted = false,
  variant = "full",
}: {
  className?: string;
  subtitle?: string;
  inverted?: boolean;
  /** full = taller lockup; compact = smaller same official logo */
  variant?: "full" | "compact";
}) {
  const heightClass = variant === "compact" ? "h-10 sm:h-11" : "h-11 sm:h-12";

  // The official logo is full-colour artwork (dark frame, white plate, red type) and is never
  // recoloured. The "-clear" file is the same artwork with the white corners made transparent,
  // so it sits cleanly on both light and dark surfaces without a white box around it.
  return (
    <div className={cn("min-w-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/medias-elasticas-logo-clear.png"
        alt="Medias elásticas Ofelia Villegas"
        width={608}
        height={164}
        className={cn(
          "w-auto max-w-full object-contain",
          heightClass,
          inverted && "rounded-md ring-1 ring-white/15",
        )}
      />
      <span className="sr-only">{subtitle}</span>
    </div>
  );
}

/** @deprecated Prefer BrandLockup — kept for any residual compact mark imports. */
export function BrandMark({ className, title = "Medias elásticas" }: { className?: string; title?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/medias-elasticas-logo.png"
      alt={title}
      width={608}
      height={164}
      className={cn("h-10 w-auto object-contain", className)}
    />
  );
}
