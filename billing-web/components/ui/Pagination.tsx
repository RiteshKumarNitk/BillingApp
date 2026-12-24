import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/ui/cn";

/** Link-based pagination for server-rendered lists: "Showing 21–40 of 312", previous / next. */
export function Pagination({
  page,
  pageSize,
  total,
  hrefFor,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefFor: (page: number) => string;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  const btn = "inline-flex h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50";
  const off = "pointer-events-none opacity-40";
  return (
    <nav aria-label="Pagination" className={cn("flex flex-col items-center justify-between gap-3 sm:flex-row", className)}>
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium text-gray-900">{first.toLocaleString("en-IN")}</span>–
        <span className="font-medium text-gray-900">{last.toLocaleString("en-IN")}</span> of{" "}
        <span className="font-medium text-gray-900">{total.toLocaleString("en-IN")}</span>
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Link href={hrefFor(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={cn(btn, page <= 1 && off)}>
            <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
          </Link>
          <span className="px-1 text-sm tabular-nums text-gray-500">
            {page} / {totalPages}
          </span>
          <Link href={hrefFor(page + 1)} aria-disabled={page >= totalPages} tabIndex={page >= totalPages ? -1 : undefined} className={cn(btn, page >= totalPages && off)}>
            Next <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      )}
    </nav>
  );
}
