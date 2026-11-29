/**
 * Strapi 5 REST API Client (Next.js)
 *
 * Fetches content from the Strapi CMS.
 * Server components use ISR revalidation.
 * Client components use NEXT_PUBLIC_ env vars.
 */

const STRAPI_URL = process.env.STRAPI_URL || process.env.NEXT_PUBLIC_STRAPI_URL || 'http://localhost:1337';
const STRAPI_TOKEN = process.env.STRAPI_TOKEN || '';

export { STRAPI_URL };

// ISR revalidation period (seconds). 24h safety-net TTL — Strapi lifecycle
// hooks call /api/revalidate on every content change so pages reflect edits
// within seconds. This TTL only kicks in if the webhook is skipped (secret
// missing, network hiccup) or for content whose collection lacks a
// lifecycles.js. Was 3600 (1h) — bumped to 86400 to keep ISR write volume
// well under Vercel Hobby's 200K/mo limit (xceed-website hit 260K on 1h TTL).
const REVALIDATE = 86400; // 24 hours

// ═══ Fetch helper ═══

export async function fetchAPI<T = any>(
  endpoint: string,
  params: Record<string, string> = {},
  options: { noCache?: boolean } = {},
): Promise<T> {
  const url = new URL(`/api${endpoint}`, STRAPI_URL);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  // Pages that need to reflect CMS edits within the same request
  // (typically paired with `export const dynamic = 'force-dynamic'`)
  // pass noCache: true so the fetch skips Next.js data cache entirely.
  // Default is the 24h ISR cache (busted on save via site-wide revalidation).
  //
  // Cache tag: every fetch is tagged with its endpoint path so the CMS
  // lifecycle hooks can target invalidation precisely via revalidateTag.
  // Without tags, revalidatePath only clears the rendered page; the
  // underlying fetch result stays cached until TTL expiry, so re-renders
  // after save still serve stale data (Anna 30 Oct 2026 — reset-room-page
  // edits visible in API but not in the HTML until next deploy).
  const cacheOpts = options.noCache
    ? { cache: 'no-store' as const }
    : { next: { revalidate: REVALIDATE, tags: [`strapi:${endpoint}`] } };

  const res = await fetch(url.toString(), {
    headers: {
      'Content-Type': 'application/json',
      ...(STRAPI_TOKEN && { Authorization: `Bearer ${STRAPI_TOKEN}` }),
    },
    ...cacheOpts,
  });

  if (!res.ok) throw new Error(`Strapi ${res.status}: ${res.statusText}`);
  return res.json();
}

// ═══ Stale-while-revalidate wrapper ═══
//
// Problem this solves: getters like getNavigation / getSiteSettings used to
// `try { fetch } catch { return hardcodedFallback }`. After a deploy, Next.js
// ISR wipes its cache, and if Strapi was slow to warm up, that first request
// would hit the catch path and Next.js would cache the hardcoded fallback for
// 24h. Editors would make CMS changes, fire a revalidate, Next.js would re-
// render — but the underlying constant hadn't changed, so the stale fallback
// just got re-cached. The "menu reverted after deploy" bug class.
//
// Fix: on any fetch failure, retry with short backoff (handles the common
// Strapi cold-start case, 2-3s to warm). If still failing, serve the last-
// known-good response cached in this Node process. Only fall through to the
// caller's hardcoded fallback if we have LITERALLY NEVER had a good response
// in this process lifetime (fresh boot + Strapi down). When we do serve a
// stale or fallback response, call noStore() so Next.js doesn't cache it for
// 24h — the very next request will try again.
//
// Module-level map persists for the lifetime of the Node process. In
// Coolify's long-running container this is hours-to-days; survives deploys
// via the lastGood cache only if it survives the process restart, which it
// doesn't — so the first post-deploy request is the only vulnerable window,
// and even then the 3-attempt retry usually catches a warm Strapi.
const lastGoodByKey = new Map<string, unknown>();

export async function fetchAPIWithStale<T = any>(
  endpoint: string,
  params: Record<string, string> = {},
  options: { cacheKey?: string } = {},
): Promise<T> {
  const cacheKey = options.cacheKey
    ?? `${endpoint}?${new URLSearchParams(params).toString()}`;

  // Attempts at t=0ms, t=500ms, t=1500ms. Worst-case 2s wait before we fall
  // back to serving stale. Longer than that and the user-perceived load
  // starts hurting more than the stale data would.
  const delays = [0, 500, 1500];
  let lastError: unknown;
  for (const delay of delays) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
      const result = await fetchAPI<T>(endpoint, params);
      lastGoodByKey.set(cacheKey, result);
      return result;
    } catch (err) {
      lastError = err;
    }
  }

  if (lastGoodByKey.has(cacheKey)) {
    // Serve last-known-good but tell Next.js not to cache this stale render.
    // Next request has another chance to hit a warm Strapi.
    const { unstable_noStore } = await import('next/cache');
    unstable_noStore();
    return lastGoodByKey.get(cacheKey) as T;
  }

  throw lastError;
}

// ═══ Media helpers (Strapi 5 flat format) ═══

export type MediaSize = 'thumbnail' | 'small' | 'medium' | 'large' | 'xlarge' | 'original';

/**
 * Strapi auto-generates resized variants on upload (see cms/config/plugins.js
 * breakpoints: thumbnail 245, small 500, medium 750, large 1200, xlarge 1920).
 * Pass a `size` to opt into the smaller variant for cards/thumbnails — saves
 * payload weight. Default returns the original (full-res), so all existing
 * call sites keep working unchanged.
 *
 * Use:
 *   - article/product card thumbnails: 'medium' (750)
 *   - page hero / featured image: 'large' (1200)
 *   - logo / icon / cert badge: 'small' (500) or 'thumbnail' (245)
 *   - OG / share image: 'large'
 */
export function mediaUrl(media: any, size: MediaSize = 'original'): string {
  if (!media?.url) return '';
  if (size !== 'original' && media.formats?.[size]?.url) {
    const u = media.formats[size].url as string;
    return u.startsWith('http') ? u : `${STRAPI_URL}${u}`;
  }
  if (media.url.startsWith('http')) return media.url;
  return `${STRAPI_URL}${media.url}`;
}

/** Extract URLs from a Strapi media array (multiple files field) */
export function mediaUrls(media: any, size: MediaSize = 'original'): string[] {
  if (!media) return [];
  if (Array.isArray(media)) return media.map(m => mediaUrl(m, size)).filter(Boolean);
  if (media.url) return [mediaUrl(media, size)];
  return [];
}

// ═══ Order API (client-side, POST) ═══

export async function createOrder(orderData: any) {
  const baseUrl = typeof window !== 'undefined'
    ? (process.env.NEXT_PUBLIC_STRAPI_URL || 'http://localhost:1337')
    : STRAPI_URL;

  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: orderData }),
  });
  return res.json();
}
