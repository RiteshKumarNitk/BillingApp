import { corsResponse } from '@/lib/cors';
import { MUSIC_TRACKS, toPublicTrack } from '@/lib/discover/music';

// GET /api/mobile/discover/music — the background tracks an owner can put on a post. Public.
export async function GET() {
  return corsResponse({ tracks: MUSIC_TRACKS.map((t) => toPublicTrack(t)) });
}

export { OPTIONS } from '@/lib/cors';
