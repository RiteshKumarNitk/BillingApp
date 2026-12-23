// Uploaded images live on Cloudinary at their stored size (up to the cap in app/api/upload), but
// menus and the storefront show them as small cards: the shop page measured 642 KB for 300 items
// (U6). Cloudinary resizes and converts on its CDN when the URL carries a transformation, so a
// card can ask for a width-limited, auto-format (WebP/AVIF), auto-quality version instead.
//
// Anything that isn't a plain Cloudinary upload URL is returned unchanged.

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
// First path segment after /upload/ when it is already a transformation, e.g. "w_200,c_fill".
const TRANSFORMATION_SEGMENT = /^[a-z]{1,3}_[^/]*$/;

export function thumbnailUrl(url: string | null | undefined, width: number): string {
  if (!url) return "";
  const match = CLOUDINARY_UPLOAD.exec(url);
  if (!match) return url;
  const [, prefix, rest] = match;
  const firstSegment = rest.split("/")[0];
  if (TRANSFORMATION_SEGMENT.test(firstSegment)) return url;
  const w = Math.max(16, Math.min(2000, Math.round(width)));
  return `${prefix}f_auto,q_auto,c_limit,w_${w}/${rest}`;
}
