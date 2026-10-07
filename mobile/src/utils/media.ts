import * as VideoThumbnails from 'expo-video-thumbnails';

export const MAX_CHAT_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_CHAT_PHOTOS = 10;

export function isVideoAsset(asset: { type?: string | null; mimeType?: string | null }): boolean {
  return asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
}

export async function makeVideoThumb(videoUri: string): Promise<string | null> {
  for (const time of [1000, 0]) {
    try {
      const t = await VideoThumbnails.getThumbnailAsync(videoUri, { time, quality: 0.7 });
      return t.uri;
    } catch {
      continue;
    }
  }
  return null;
}
