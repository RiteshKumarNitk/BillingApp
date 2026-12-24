import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { loadStudioState } from '@/lib/website/studio/server';
import PreviewFrame from '@/components/website/studio/PreviewFrame';

// The owner's draft website. Only the signed-in store owner can open it (it shows unpublished
// changes); proxy.ts already requires a staff session for this path. Inside the Studio it runs in
// an iframe (?embed=1) and follows the editor's unsaved changes; opened directly it shows the
// last saved draft.

export const metadata: Metadata = {
  title: 'Draft preview',
  robots: { index: false, follow: false },
};

export default async function StudioPreviewPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/login');
  const tenantId = session.user.tenantId;
  const isOwner = session.user.role === 'ADMIN' || session.user.role === 'SUPERADMIN';
  if (!tenantId || !isOwner) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <div className="max-w-sm rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-gray-900">Only the store owner can preview the website</h1>
          <p className="mt-2 text-sm text-gray-500">Ask the owner of this store to open Website Studio.</p>
          <Link href="/dashboard" className="mt-4 inline-flex h-9 items-center rounded-lg bg-gray-900 px-4 text-sm font-semibold text-white">Go to dashboard</Link>
        </div>
      </main>
    );
  }
  const state = await loadStudioState(tenantId);
  if (!state) redirect('/dashboard');
  const { embed } = await searchParams;
  const embedded = embed === '1';
  return <PreviewFrame initialConfig={state.draft} data={state.data} mode="preview" embedded={embedded} banner={embedded ? undefined : { kind: 'draft' }} />;
}
