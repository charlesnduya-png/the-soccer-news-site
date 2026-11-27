import type { NewsArticle } from "@/lib/types";

export const NEWS_IMAGE_PLACEHOLDER = "/news-placeholder.svg";

const resolvedImageCache = new Map<
  string,
  { image: string; expiresAt: number }
>();

const resolveInflight = new Map<string, Promise<string | null>>();

const RESOLVE_TTL_MS = 30 * 60 * 1000;

export function isHttpImageUrl(url?: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

export function isLocalImageUrl(url?: string | null): url is string {
  return Boolean(
    url &&
      (url.startsWith("/api/admin/media/") ||
        url.startsWith("/api/image?") ||
        url.startsWith("/news-placeholder") ||
        url.startsWith("/uploads/"))
  );
}

export function isCacheableImageUrl(url?: string | null): url is string {
  return isHttpImageUrl(url) || isLocalImageUrl(url);
}

/** True when the RSS/GNews thumbnail is likely broken or blocked in browsers. */
export function isFragileNewsImage(url?: string | null): boolean {
  if (typeof url !== "string" || !url) return true;
  // Inline local checks — avoid type-predicate narrowing to `never`.
  if (
    url.startsWith("/api/admin/media/") ||
    url.startsWith("/api/image?") ||
    url.startsWith("/news-placeholder") ||
    url.startsWith("/uploads/")
  ) {
    return false;
  }
  if (!/^https?:\/\//i.test(url)) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes("news.google.com") ||
    lower.includes("encrypted-tbn") ||
    lower.includes("gstatic.com/images") ||
    lower.includes("googleusercontent.com/news") ||
    lower.includes("lh3.googleusercontent.com") ||
    // Tiny tracking / 1px style assets
    /[=/](1x1|pixel|spacer)\.(gif|png|jpg)/i.test(lower)
  );
}

export function proxyNewsImageUrl(src: string): string {
  if (src.startsWith("/")) return src;
  if (!isHttpImageUrl(src)) return NEWS_IMAGE_PLACEHOLDER;
  return `/api/image?url=${encodeURIComponent(src)}`;
}

export function youtubeThumbCandidates(
  src: string,
  preferHighRes = false
): string[] {
  const yt = src.match(/i\.ytimg\.com\/vi\/([\w-]{11})\//i);
  if (!yt?.[1]) return [src];
  const id = yt[1];
  const mq = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const hq = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const maxres = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  const list = preferHighRes ? [maxres, hq, mq, src] : [hq, mq, src];
  return list.filter((value, index, all) => all.indexOf(value) === index);
}

/**
 * Candidate URLs to try in order for a known image src.
 * Prefer our image proxy first so hotlink-blocked publisher CDNs still render.
 */
export function newsImageCandidates(
  src?: string | null,
  options?: { priority?: boolean }
): string[] {
  if (!src) return [NEWS_IMAGE_PLACEHOLDER];
  if (src.startsWith("/api/image?")) return [src, NEWS_IMAGE_PLACEHOLDER];
  if (src.startsWith("/")) return [src, NEWS_IMAGE_PLACEHOLDER];
  if (!isHttpImageUrl(src)) return [NEWS_IMAGE_PLACEHOLDER];

  const base = src.includes("i.ytimg.com/vi/")
    ? youtubeThumbCandidates(src, Boolean(options?.priority))
    : [src];

  const proxied = base.map((url) => proxyNewsImageUrl(url));
  // Proxy first (reliable), then direct, then placeholder.
  const list = [...proxied, ...base, NEWS_IMAGE_PLACEHOLDER];
  return list.filter((value, index, all) => all.indexOf(value) === index);
}

export function cacheResolvedNewsImage(key: string, image: string) {
  if (!key || !isCacheableImageUrl(image)) return;
  resolvedImageCache.set(key, {
    image,
    expiresAt: Date.now() + RESOLVE_TTL_MS,
  });
}

export function getCachedResolvedNewsImage(key: string): string | undefined {
  const hit = resolvedImageCache.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    resolvedImageCache.delete(key);
    return undefined;
  }
  return hit.image;
}

export function clearResolvedNewsImage(key: string) {
  if (!key) return;
  resolvedImageCache.delete(key);
  resolveInflight.delete(key);
}

export function newsImageCacheKey(article: Pick<NewsArticle, "id" | "link">) {
  return article.id || article.link;
}

/**
 * Lightweight client check: reject CMS thumbs whose filename is clearly about
 * someone/something else (e.g. HUSSEIN-og_image on a Red Cross story).
 */
export function imageLooksMismatchedForTitle(
  imageUrl: string | undefined | null,
  title?: string | null
): boolean {
  if (!imageUrl || !title?.trim()) return false;
  try {
    const file =
      new URL(imageUrl).pathname.split("/").pop()?.split(".")[0]?.toLowerCase() ??
      "";
    // Opaque CDN hashes (no separators) are not meaningful — keep those thumbs.
    if (!/[-_]/.test(file)) return false;

    const noise = new Set([
      "image",
      "photo",
      "thumb",
      "thumbnail",
      "og",
      "ogimage",
      "conversions",
      "upload",
      "uploads",
      "article",
      "news",
      "social",
      "premium",
      "untitled",
      "default",
      "featured",
      "cover",
      "poster",
      "media",
      "large",
      "small",
      "full",
    ]);
    const fileTokens = file
      .replace(/[-_]+/g, " ")
      .replace(/\d+/g, " ")
      .split(/\s+/)
      .map((token) => token.replace(/[^a-z]/g, ""))
      .filter(
        (token) =>
          token.length >= 5 &&
          !noise.has(token) &&
          /[aeiou]/.test(token)
      );
    if (fileTokens.length === 0) return false;

    const titleNorm = title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ");
    return !fileTokens.some((token) => titleNorm.includes(token));
  } catch {
    return false;
  }
}

/** Shared client resolver — dedupes in-flight requests across cards. */
export function resolveNewsImageClient(options: {
  link: string;
  articleId?: string;
  title?: string;
  existingImage?: string;
}): Promise<string | null> {
  const { link, articleId, title, existingImage } = options;
  if (!link.startsWith("http")) return Promise.resolve(null);

  const key = articleId || link;
  const cached = getCachedResolvedNewsImage(key);
  if (cached) return Promise.resolve(cached);

  const existing = resolveInflight.get(key);
  if (existing) return existing;

  const params = new URLSearchParams({ link });
  if (articleId) params.set("id", articleId);
  if (title) params.set("title", title.slice(0, 180));
  if (
    existingImage &&
    isHttpImageUrl(existingImage) &&
    !isFragileNewsImage(existingImage)
  ) {
    params.set("image", existingImage);
  }

  const promise = fetch(`/api/news-image?${params.toString()}`, {
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as { image?: string | null };
      const image = data.image?.trim() || null;
      if (image) cacheResolvedNewsImage(key, image);
      return image;
    })
    .catch(() => null)
    .finally(() => {
      resolveInflight.delete(key);
    });

  resolveInflight.set(key, promise);
  return promise;
}
