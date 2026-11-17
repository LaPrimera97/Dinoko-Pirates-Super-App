import { apiFetch } from './client';

export type AnalyticsPost = {
  id: string;
  caption: string;
  views: number;
  reactions: number;
  shares: number;
};

export type AnalyticsReel = {
  id: string;
  caption: string;
  plays: number;
  watch_seconds: number;
  avg_seconds: number;
};

export type AnalyticsSummary = {
  days: number;
  active_fans: { day: number; week: number; month: number };
  totals: { post_views: number; reactions: number; shares: number; reel_plays: number };
  top_posts: AnalyticsPost[];
  top_reels: AnalyticsReel[];
  shop: { product_views: number; checkout_starts: number; paid_orders: number };
};

export function getAnalyticsSummary(days: number, token: string | null): Promise<AnalyticsSummary> {
  return apiFetch<AnalyticsSummary>(`/admin/analytics/summary?days=${days}`, { token });
}
