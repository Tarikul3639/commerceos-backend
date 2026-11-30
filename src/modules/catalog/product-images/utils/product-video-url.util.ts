import { BadRequestException } from '@nestjs/common';

const VIDEO_FILE_PATTERN = /\.(mp4|webm)$/i;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.watch',
]);
const TIKTOK_HOSTS = new Set(['tiktok.com', 'www.tiktok.com']);

/**
 * Accepts direct MP4/WebM URLs and public video permalinks from supported
 * social providers. Embed HTML and arbitrary iframe URLs are never accepted.
 */
export function assertSupportedProductVideoUrl(value: string): void {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new BadRequestException('Enter a valid video URL');
  }

  if (url.protocol !== 'https:') {
    throw new BadRequestException('Video URLs must use HTTPS');
  }

  const host = url.hostname.toLowerCase();
  if (VIDEO_FILE_PATTERN.test(url.pathname)) return;

  if (YOUTUBE_HOSTS.has(host)) {
    const isVideo =
      (host === 'youtu.be' && url.pathname.length > 1) ||
      (url.pathname === '/watch' && Boolean(url.searchParams.get('v'))) ||
      /^\/(shorts|live|embed)\/[^/]+/.test(url.pathname);

    if (isVideo) return;
  }

  if (FACEBOOK_HOSTS.has(host)) {
    const isVideo =
      /\/(videos|watch|reel|reels)\//.test(url.pathname) ||
      (host === 'fb.watch' && url.pathname.length > 1) ||
      url.pathname.startsWith('/share/v/') ||
      url.pathname.startsWith('/share/r/');

    if (isVideo) return;
  }

  if (TIKTOK_HOSTS.has(host)) {
    if (/^\/@[^/]+\/video\/\d+\/?$/.test(url.pathname)) return;
  }

  throw new BadRequestException(
    'Use an MP4/WebM link or a public YouTube, Facebook, or TikTok video URL',
  );
}
