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

  // The official logo is a full-colour artwork (dark frame, white plate, red type).
  // It must never be recoloured: `brightness-0 invert` flattens it into a blank white box.
  // On dark surfaces, the logo sits on its own white plate instead.
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/medias-elasticas-logo.png"
      alt="Medias elásticas Ofelia Villegas"
      width={608}
      height={164}
      className={cn("w-auto max-w-full object-contain", heightClass)}
    />
  );

  return (
    <div className={cn("min-w-0", className)}>
      {inverted ? (
        <span className="inline-flex max-w-full rounded-xl bg-white p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.35)] ring-1 ring-white/20">
          {image}
        </span>
      ) : (
        image
      )}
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
