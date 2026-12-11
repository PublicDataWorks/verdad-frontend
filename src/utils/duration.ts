const pad = (n: number) => String(n).padStart(2, '0')

/** 754 -> "12:34", 3723 -> "1:02:03", 5 -> "0:05". Floors. null, NaN or negative -> null. */
export function formatOffset(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return null
  }
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
