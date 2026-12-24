import type { ReactNode } from "react";
import { DISPLAY_HEADING, EYEBROW_CLASS } from "./tokens";
import { cn } from "@/lib/ui/cn";

// Shared section wrapper: eyebrow, heading, subtitle, then the section's content. `title` and
// `subtitle` accept ReactNode so callers can still compose a highlighted span or a <br/>.
// A server component (it used framer-motion before, which every marketing page then shipped).
export default function Section({
  id,
  eyebrow,
  title,
  subtitle,
  children,
  className = "bg-white py-24",
  containerClassName = "mx-auto max-w-7xl px-6",
  headerClassName = "text-center",
}: {
  id?: string;
  eyebrow?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  className?: string;
  containerClassName?: string;
  headerClassName?: string;
}) {
  const hasHeader = eyebrow || title || subtitle;

  return (
    <section id={id} className={cn("relative scroll-mt-20", className)}>
      <div className={containerClassName}>
        {hasHeader && (
          <div className={headerClassName}>
            {eyebrow && <div className={EYEBROW_CLASS}>{eyebrow}</div>}
            {title && <h2 className={cn(DISPLAY_HEADING, "text-3xl leading-tight sm:text-4xl md:text-[2.75rem]")}>{title}</h2>}
            {subtitle && <p className={cn("mt-4 max-w-2xl text-lg leading-relaxed text-gray-600", headerClassName.includes("text-center") && "mx-auto")}>{subtitle}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
