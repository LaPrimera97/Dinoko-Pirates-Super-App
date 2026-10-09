const NETWORK_PATTERN = /network request failed|failed to fetch|timed out|timeout|network error/i;

export function friendlyError(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const message = e instanceof Error ? e.message.trim() : '';
  if (NETWORK_PATTERN.test(message)) {
    return "Can't reach the server. Check your connection and try again.";
  }
  if (message && message.length <= 120 && !message.startsWith('{') && !/^[A-Za-z]*Error:/.test(message)) {
    return message;
  }
  return fallback;
}
