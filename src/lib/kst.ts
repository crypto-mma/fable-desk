/** "2026-12-24 08:00 KST" */
export function formatKst(ms: number): string {
  const shifted = new Date(ms + 9 * 3_600_000).toISOString();
  return `${shifted.slice(0, 10)} ${shifted.slice(11, 16)} KST`;
}
