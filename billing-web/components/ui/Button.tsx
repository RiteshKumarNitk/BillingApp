import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/ui/cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "dangerSoft";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary-600 text-white shadow-sm hover:bg-primary-700 active:bg-primary-800 disabled:bg-primary-300",
  secondary: "bg-gray-900 text-white shadow-sm hover:bg-gray-800 disabled:bg-gray-300",
  outline: "border border-gray-300 bg-white text-gray-800 shadow-sm hover:bg-gray-50 hover:border-gray-400 disabled:text-gray-400",
  ghost: "text-gray-700 hover:bg-gray-100 hover:text-gray-900 disabled:text-gray-400",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 disabled:bg-red-300",
  // For a destructive action that sits next to the main one (Reject beside Accept): visible, not loud.
  dangerSoft: "border border-red-200 bg-white text-red-700 hover:bg-red-50 hover:border-red-300 disabled:text-red-300",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-sm",
  md: "h-10 gap-2 rounded-lg px-4 text-sm",
  lg: "h-12 gap-2 rounded-xl px-5 text-base",
};

export function buttonClass({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex select-none items-center justify-center font-semibold transition-colors duration-150 disabled:cursor-not-allowed",
    VARIANTS[variant], SIZES[size], className
  );
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode };

/** The app's button. `loading` disables it and shows a spinner, which also stops double submits. */
export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant, size, loading = false, icon, className, children, disabled, type = "button", ...rest }, ref
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass({ variant, size, className })} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant, size, icon, className, children }: { href: string; variant?: Variant; size?: Size; icon?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClass({ variant, size, className })}>
      {icon}
      {children}
    </Link>
  );
}
