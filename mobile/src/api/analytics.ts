import { apiFetch } from './client';

export type DailyPoint = { date: string; engagement: number; active_fans: number };

export type AnalyticsPost = {
  id: string;
  caption: string;
  thumbnail_url: string | null;
  views: number;
  reactions: number;
  shares: number;
};

export type AnalyticsReel = {
  id: string;
  caption: string;
  thumbnail_url: string | null;
  plays: number;
  watch_seconds: number;
  avg_seconds: number;
};

export type AnalyticsTotals = {
  post_views: number;
  reactions: number;
  shares: number;
  reel_plays: number;
  product_views: number;
  checkout_starts: number;
  paid_orders: number;
};

export type AnalyticsSummary = {
  days: number;
  active_fans: { day: number; week: number; month: number; period: number; previous: number };
  totals: { post_views: number; reactions: number; shares: number; reel_plays: number };
  previous: AnalyticsTotals;
  daily: DailyPoint[];
  top_posts: AnalyticsPost[];
  top_reels: AnalyticsReel[];
  shop: { product_views: number; checkout_starts: number; paid_orders: number };
};

export type MyActivity = {
  days: number;
  active_days: number;
  posts_viewed: number;
  reels_watched: number;
  reel_seconds: number;
  reactions: number;
  shares: number;
  orders: number;
  daily: DailyPoint[];
};

export function getAnalyticsSummary(days: number, token: string | null): Promise<AnalyticsSummary> {
  return apiFetch<AnalyticsSummary>(`/admin/analytics/summary?days=${days}`, { token });
}

export function getMyActivity(days: number, token: string | null): Promise<MyActivity> {
  return apiFetch<MyActivity>(`/users/me/activity?days=${days}`, { token });
}
