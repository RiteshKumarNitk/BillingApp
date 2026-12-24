import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { readJson, requireDiscoverOwner } from '@/lib/discover/auth';
import { signDiscoverUpload } from '@/lib/discover/media';
import { uploadRequestSchema } from '@/lib/discover/validation';

// POST /api/mobile/discover/owner/upload { type: "image" | "video" } — a one-hour signature for
// uploading one file straight to Cloudinary, into this cafe's Discover folder only. The app posts
// the file and the returned fields to uploadUrl, then sends the returned public_id to ./posts.
export async function POST(request: Request) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant, user } = auth.owner;
  if (!checkRateLimit(`discover-upload:${user.id}`, 40, 10 * 60 * 1000)) {
    return corsResponse({ error: 'Too many uploads. Please wait a few minutes.' }, { status: 429 });
  }
  const parsed = uploadRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: 'Choose a photo or a video.' }, { status: 400 });
  const signed = signDiscoverUpload(tenant.id, parsed.data.type);
  if (!signed) {
    log.error('discover.upload_not_configured');
    return corsResponse({ error: "Uploads aren't set up on this server yet." }, { status: 503 });
  }
  return corsResponse(signed);
}

export { OPTIONS } from '@/lib/cors';
