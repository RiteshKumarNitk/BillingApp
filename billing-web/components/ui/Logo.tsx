import { useId } from "react";
import { cn } from "@/lib/ui/cn";

// The CafeOS mark: the coffee cup from the app icon (cafeos-app/branding/generate-icons.cjs) on
// the brand coral, so the website, the dashboard and the phone app share one logo.
const CUP = (
  <>
    <g fill="#fff">
      <path d="M328 440 H612 Q640 440 640 468 V600 C640 677 577 740 500 740 H440 C363 740 300 677 300 600 V468 Q300 440 328 440 Z" />
      <rect x="236" y="772" width="468" height="46" rx="23" />
    </g>
    <circle cx="652" cy="540" r="74" fill="none" stroke="#fff" strokeWidth="44" />
    <g fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" opacity="0.92">
      <path d="M390 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86" />
      <path d="M470 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86" />
      <path d="M550 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86" />
    </g>
  </>
);

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  // Each mark needs its own gradient id: when two share one and the first sits in a hidden
  // element (the desktop panel on a phone), browsers draw the other one blank.
  const gradientId = `cafeos-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" role="img" aria-label="CafeOS" className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A5C" />
          <stop offset="0.55" stopColor="#FF6B4A" />
          <stop offset="1" stopColor="#E8553A" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="232" fill={`url(#${gradientId})`} />
      <g transform="translate(512 512) scale(0.78) translate(-492 -512)">{CUP}</g>
    </svg>
  );
}

/** Mark + wordmark. `tone="light"` for dark backgrounds. */
export function Logo({ size = 32, tone = "dark", className }: { size?: number; tone?: "dark" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <span className={cn("font-semibold tracking-tight", size >= 36 ? "text-xl" : "text-lg", tone === "light" ? "text-white" : "text-gray-900")}>
        Cafe<span className="text-primary-500">OS</span>
      </span>
    </span>
  );
}
