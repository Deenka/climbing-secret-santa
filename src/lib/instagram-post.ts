/**
 * The post's short code from an Instagram post or reel link, e.g.
 * https://www.instagram.com/p/C1a2B3c4D5e/ or instagram.com/reel/…, or null.
 */
export function instagramPostCode(url: string): string | null {
  const match = url.trim().match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/i);
  return match ? match[1] : null;
}

export const instagramPostUrl = (code: string) => `https://www.instagram.com/p/${code}/`;
export const instagramEmbedUrl = (code: string) => `https://www.instagram.com/p/${code}/embed/captioned/`;
