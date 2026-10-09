import { Image } from 'react-native';

const cache = new Map<string, number>();

export function getCachedRatio(uri: string | null | undefined): number | undefined {
  return uri ? cache.get(uri) : undefined;
}

export function measureRatio(uri: string, timeoutMs = 3000): Promise<number | undefined> {
  const hit = cache.get(uri);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), timeoutMs);
    Image.getSize(
      uri,
      (w, h) => {
        clearTimeout(timer);
        if (w && h) {
          cache.set(uri, w / h);
          resolve(w / h);
        } else {
          resolve(undefined);
        }
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      }
    );
  });
}
