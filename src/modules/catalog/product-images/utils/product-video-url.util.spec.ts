import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { assertSupportedProductVideoUrl } from './product-video-url.util.js';

describe('assertSupportedProductVideoUrl', () => {
  it.each([
    'https://www.youtube.com/watch?v=video123',
    'https://youtu.be/video123',
    'https://www.facebook.com/watch/?v=123456',
    'https://www.facebook.com/user/videos/123456',
    'https://www.facebook.com/share/v/123456/',
    'https://www.facebook.com/share/r/123456/',
    'https://www.tiktok.com/@creator/video/1234567890',
    'https://cdn.example.com/products/video.mp4',
    'https://cdn.example.com/products/video.webm?download=1',
  ])('accepts supported video URL: %s', (url) => {
    expect(() => assertSupportedProductVideoUrl(url)).not.toThrow();
  });

  it.each([
    'http://www.youtube.com/watch?v=video123',
    'https://example.com/embed/anything',
    'https://www.tiktok.com/@creator',
    'https://www.facebook.com/profile.php?id=123',
    'not-a-url',
  ])('rejects unsupported video URL: %s', (url) => {
    expect(() => assertSupportedProductVideoUrl(url)).toThrow(
      BadRequestException,
    );
  });
});
