import { SITE_URL } from '../marketing/seo';

// Background music an owner can put on a Discover post. Generated in-house by
// scripts/discover/generate-music.cjs (procedural synth, no samples), so there is nothing to
// license; the files live in public/discover/music/. Owners can't upload their own audio, which
// keeps copyrighted songs out of the feed. Keep this list in step with the generator script.

export interface MusicTrack {
  id: string;
  title: string;
  mood: string;
  durationSec: number;
}

export const MUSIC_TRACKS: readonly MusicTrack[] = [
  { id: 'morning-brew', title: 'Morning Brew', mood: 'Bright', durationSec: 30 },
  { id: 'slow-pour', title: 'Slow Pour', mood: 'Calm', durationSec: 30 },
  { id: 'corner-table', title: 'Corner Table', mood: 'Easy', durationSec: 30 },
  { id: 'sunday-brunch', title: 'Sunday Brunch', mood: 'Upbeat', durationSec: 30 },
  { id: 'late-night-latte', title: 'Late Night Latte', mood: 'Mellow', durationSec: 30 },
  { id: 'street-food', title: 'Street Food', mood: 'Energetic', durationSec: 30 },
];

export function getMusicTrack(id: string | null | undefined): MusicTrack | null {
  if (!id) return null;
  return MUSIC_TRACKS.find((t) => t.id === id) ?? null;
}

export function toPublicTrack(track: MusicTrack, baseUrl: string = SITE_URL) {
  return { ...track, artist: 'CafeOS Music', url: `${baseUrl}/discover/music/${track.id}.m4a` };
}
