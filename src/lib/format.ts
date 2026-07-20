const MS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / MS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % SECONDS_PER_MINUTE).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}
