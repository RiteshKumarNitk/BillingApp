// POS-shaped placeholder: item grid on the left, order panel on the right (U3).
export default function BillingLoading() {
  return (
    <div className="flex gap-4 h-[calc(100vh-10rem)] animate-pulse" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading billing…</span>
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="h-11 rounded-xl bg-white border border-gray-100" />
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl bg-white border border-gray-100 overflow-hidden">
              <div className="aspect-square bg-gray-100" />
              <div className="p-3 space-y-2">
                <div className="h-3 w-3/4 rounded bg-gray-100" />
                <div className="h-3 w-1/3 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden lg:flex w-80 xl:w-96 flex-col gap-3 rounded-2xl bg-white border border-gray-100 p-5">
        <div className="h-5 w-32 rounded bg-gray-200" />
        <div className="flex-1" />
        <div className="h-4 w-full rounded bg-gray-100" />
        <div className="h-4 w-full rounded bg-gray-100" />
        <div className="h-12 w-full rounded-xl bg-gray-200" />
      </div>
    </div>
  );
}
