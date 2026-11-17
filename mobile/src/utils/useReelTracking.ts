import { useEffect } from 'react';
import { track } from './analytics';

const MIN_WATCH_MS = 1000;
const MAX_WATCH_MS = 10 * 60 * 1000;

export function useReelWatchTracking(postId: string, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const startedAt = Date.now();
    return () => {
      const ms = Math.min(Date.now() - startedAt, MAX_WATCH_MS);
      if (ms >= MIN_WATCH_MS) track('reel_watched', { target_id: postId, value: ms });
    };
  }, [postId, active]);
}
