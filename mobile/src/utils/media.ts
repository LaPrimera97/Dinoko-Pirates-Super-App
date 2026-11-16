import { Platform } from 'react-native';
import * as VideoThumbnails from 'expo-video-thumbnails';

export const MAX_CHAT_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_CHAT_PHOTOS = 10;

export function isVideoAsset(asset: { type?: string | null; mimeType?: string | null }): boolean {
  return asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
}

function makeWebVideoThumb(videoUri: string): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let finished = false;
    const done = (value: string | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve(value);
    };
    const timer = setTimeout(() => done(null), 8000);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => done(null);
    video.onloadeddata = () => {
      const target = Math.min(1, (video.duration || 1) / 2);
      video.currentTime = target;
    };
    video.onseeked = () => {
      try {
        const sourceWidth = video.videoWidth || 640;
        const sourceHeight = video.videoHeight || 360;
        const scale = Math.min(1, 640 / sourceWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(sourceWidth * scale);
        canvas.height = Math.round(sourceHeight * scale);
        const context = canvas.getContext('2d');
        if (!context) {
          done(null);
          return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => done(blob ? URL.createObjectURL(blob) : null),
          'image/jpeg',
          0.7
        );
      } catch {
        done(null);
      }
    };
    video.src = videoUri;
  });
}

export async function makeVideoThumb(videoUri: string): Promise<string | null> {
  if (Platform.OS === 'web') return makeWebVideoThumb(videoUri);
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
