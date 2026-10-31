export function formatRand(cents: number): string {
  return 'R' + (cents / 100).toFixed(2);
}
