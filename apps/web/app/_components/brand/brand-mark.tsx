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
  const heightClass = variant === "compact" ? "h-8 sm:h-9" : "h-9 sm:h-10";

  return (
    <div className={cn("min-w-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/medias-elasticas-logo.png"
        alt="Medias elásticas Ofelia Villegas"
        width={608}
        height={164}
        className={cn("w-auto max-w-full object-contain", heightClass, inverted && "brightness-0 invert")}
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
