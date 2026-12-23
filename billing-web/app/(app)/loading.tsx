// Shown inside the app shell (sidebar and top bar stay put) while any staff page loads. Shaped
// like a typical page — title, summary cards, a table — so content lands where the eye already is
// instead of replacing a centred spinner (U3).
export default function AppLoading() {
  return (
    <div className="max-w-6xl mx-auto animate-pulse" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="mb-6 space-y-2">
        <div className="h-7 w-56 rounded-lg bg-gray-200" />
        <div className="h-4 w-80 max-w-full rounded bg-gray-100" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-gray-100 bg-white p-4 space-y-3">
            <div className="h-3 w-20 rounded bg-gray-100" />
            <div className="h-6 w-28 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden">
        <div className="h-11 border-b border-gray-100 bg-gray-50" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-gray-50 last:border-0">
            <div className="h-4 w-1/4 rounded bg-gray-100" />
            <div className="h-4 w-1/6 rounded bg-gray-100" />
            <div className="h-4 w-1/5 rounded bg-gray-100 ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
