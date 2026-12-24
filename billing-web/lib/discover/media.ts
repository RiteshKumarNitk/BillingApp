import { v2 as cloudinary } from 'cloudinary';
import { DISCOVER_LIMITS } from './constants';

// Discover media lives in Cloudinary under discover/<tenantId>/. The owner's app uploads the file
// straight to Cloudinary with a short-lived signature from this server (videos are too big to pass
// through a serverless function), then sends back only the public ids. The server looks each one
// up with the Admin API before saving a post, so a post can only point at a file this cafe
// uploaded, within the size and length limits. Delivery URLs are built here, never taken from the
// client.

export type DiscoverMediaType = 'image' | 'video';

export interface StoredMedia {
  type: DiscoverMediaType;
  publicId: string;
  url: string;
  thumbUrl: string;
  posterUrl: string | null;
  width: number;
  height: number;
  durationSec: number | null;
}

interface CloudinarySettings {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  uploadPrefix: string;
}

// The usual CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET (same as app/api/upload), or the SDK's
// own CLOUDINARY_URL. Returns null when uploads aren't configured.
export function cloudinarySettings(): CloudinarySettings | null {
  const { CLOUDINARY_CLOUD_NAME: name, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (name && key && secret) cloudinary.config({ cloud_name: name, api_key: key, api_secret: secret });
  const c = cloudinary.config();
  if (!c.cloud_name || !c.api_key || !c.api_secret) return null;
  const prefix = typeof c.upload_prefix === 'string' && c.upload_prefix ? c.upload_prefix : 'https://api.cloudinary.com';
  return { cloudName: c.cloud_name, apiKey: c.api_key, apiSecret: c.api_secret, uploadPrefix: prefix.replace(/\/+$/, '') };
}

export function discoverFolder(tenantId: string) {
  return `discover/${tenantId}`;
}

const ALLOWED_FORMATS: Record<DiscoverMediaType, string> = {
  image: 'jpg,jpeg,png,webp,heic,heif',
  video: 'mp4,mov,m4v,webm,3gp',
};

// Signature for one direct upload. Cloudinary accepts it for an hour; it only allows uploads into
// this cafe's folder, in the listed formats.
export function signDiscoverUpload(tenantId: string, type: DiscoverMediaType) {
  const cfg = cloudinarySettings();
  if (!cfg) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { allowed_formats: ALLOWED_FORMATS[type], folder: discoverFolder(tenantId), timestamp };
  const signature = cloudinary.utils.api_sign_request(params, cfg.apiSecret);
  return {
    uploadUrl: `${cfg.uploadPrefix}/v1_1/${cfg.cloudName}/${type}/upload`,
    fields: { ...params, timestamp: String(timestamp), api_key: cfg.apiKey, signature },
    maxBytes: type === 'image' ? DISCOVER_LIMITS.imageMaxBytes : DISCOVER_LIMITS.videoMaxBytes,
    maxDurationSec: type === 'video' ? DISCOVER_LIMITS.videoMaxSeconds : null,
  };
}

const ID_SEGMENT = /^[A-Za-z0-9_-]{1,120}$/;

export function isOwnDiscoverPublicId(tenantId: string, publicId: string): boolean {
  const prefix = `${discoverFolder(tenantId)}/`;
  return publicId.startsWith(prefix) && ID_SEGMENT.test(publicId.slice(prefix.length));
}

export function buildMediaUrls(type: DiscoverMediaType, publicId: string, version?: number | string) {
  if (type === 'image') {
    return {
      url: cloudinary.url(publicId, {
        secure: true, version, resource_type: 'image', fetch_format: 'auto', quality: 'auto',
        transformation: [{ width: 1080, height: 1920, crop: 'limit' }],
      }),
      thumbUrl: cloudinary.url(publicId, {
        secure: true, version, resource_type: 'image', fetch_format: 'auto', quality: 'auto',
        transformation: [{ width: 480, height: 480, crop: 'fill', gravity: 'auto' }],
      }),
      posterUrl: null,
    };
  }
  const poster = (w: number, h: number, crop: string) =>
    cloudinary.url(publicId, {
      secure: true, version, resource_type: 'video', format: 'jpg',
      transformation: [{ start_offset: '0', width: w, height: h, crop, quality: 'auto' }],
    });
  return {
    // H.264/AAC MP4 plays everywhere (Android, iOS, browsers); 720 px wide is plenty for a phone.
    url: cloudinary.url(publicId, {
      secure: true, version, resource_type: 'video', format: 'mp4',
      transformation: [{ width: 720, height: 1280, crop: 'limit', quality: 'auto', video_codec: 'h264', audio_codec: 'aac' }],
    }),
    thumbUrl: poster(480, 480, 'fill'),
    posterUrl: poster(720, 1280, 'limit'),
  };
}

export type VerifyResult = { ok: true; media: StoredMedia[] } | { ok: false; status: number; error: string };

interface CloudinaryResource {
  bytes?: number;
  width?: number;
  height?: number;
  duration?: number;
  version?: number;
}

function httpCode(e: unknown): number | undefined {
  const err = e as { error?: { http_code?: number }; http_code?: number };
  return err?.error?.http_code ?? err?.http_code;
}

export async function verifyDiscoverUploads(
  tenantId: string,
  items: { type: DiscoverMediaType; publicId: string }[],
): Promise<VerifyResult> {
  if (!cloudinarySettings()) return { ok: false, status: 503, error: "Uploads aren't set up on this server yet." };
  const seen = new Set<string>();
  const media: StoredMedia[] = [];
  for (const item of items) {
    if (!isOwnDiscoverPublicId(tenantId, item.publicId)) {
      return { ok: false, status: 400, error: "One of the files wasn't uploaded for your cafe. Upload it again." };
    }
    if (seen.has(item.publicId)) return { ok: false, status: 400, error: 'The same file was added twice.' };
    seen.add(item.publicId);

    let r: CloudinaryResource;
    try {
      r = (await cloudinary.api.resource(item.publicId, { resource_type: item.type, type: 'upload' })) as CloudinaryResource;
    } catch (e) {
      if (httpCode(e) === 404) return { ok: false, status: 400, error: "One of the files wasn't found. Upload it again." };
      return { ok: false, status: 502, error: "Couldn't check your upload. Please try again." };
    }
    const bytes = Number(r.bytes ?? 0);
    const width = Number(r.width ?? 0);
    const height = Number(r.height ?? 0);
    if (!(width > 0 && height > 0)) return { ok: false, status: 400, error: "One of the files couldn't be read. Try another one." };
    let durationSec: number | null = null;
    if (item.type === 'image') {
      if (bytes > DISCOVER_LIMITS.imageMaxBytes) return { ok: false, status: 400, error: 'Photos must be under 10 MB.' };
    } else {
      durationSec = Math.round(Number(r.duration ?? 0) * 10) / 10;
      if (bytes > DISCOVER_LIMITS.videoMaxBytes) return { ok: false, status: 400, error: 'Videos must be under 100 MB.' };
      if (!(durationSec > 0)) return { ok: false, status: 400, error: "The video couldn't be read. Try another one." };
      if (durationSec > DISCOVER_LIMITS.videoMaxSeconds + 0.5) {
        return { ok: false, status: 400, error: `Videos can be up to ${DISCOVER_LIMITS.videoMaxSeconds} seconds long.` };
      }
    }
    media.push({ type: item.type, publicId: item.publicId, width, height, durationSec, ...buildMediaUrls(item.type, item.publicId, r.version) });
  }
  return { ok: true, media };
}

// Best effort, after the post is gone: a failure only leaves an orphaned file in Cloudinary.
export async function deleteDiscoverAssets(media: Pick<StoredMedia, 'type' | 'publicId'>[]): Promise<void> {
  if (!cloudinarySettings()) return;
  for (const type of ['image', 'video'] as const) {
    const ids = media.filter((m) => m.type === type).map((m) => m.publicId);
    if (ids.length === 0) continue;
    try {
      await cloudinary.api.delete_resources(ids, { resource_type: type });
    } catch {
      // logged by the caller's route if needed; never fails the request
    }
  }
}

// Reads the JSON column defensively: anything malformed is dropped rather than sent to the app.
export function parseStoredMedia(value: unknown): StoredMedia[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((m) => {
    if (!m || typeof m !== 'object') return [];
    const o = m as Record<string, unknown>;
    if ((o.type !== 'image' && o.type !== 'video') || typeof o.url !== 'string' || typeof o.publicId !== 'string') return [];
    return [{
      type: o.type,
      publicId: o.publicId,
      url: o.url,
      thumbUrl: typeof o.thumbUrl === 'string' ? o.thumbUrl : o.url,
      posterUrl: typeof o.posterUrl === 'string' ? o.posterUrl : null,
      width: Number(o.width) || 0,
      height: Number(o.height) || 0,
      durationSec: o.durationSec == null ? null : Number(o.durationSec),
    }];
  });
}
