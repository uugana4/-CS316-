// Монгол Улс 2017 оноос хойш зуны цаг хэрэглэдэггүй тул Улаанбаатар нь тогтмол UTC+8.
const UB_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Өгөгдсөн мөчийн Улаанбаатарын өдрийн 00:00 (UTC хэлбэрээр). Өдрийн хязгаарыг үүгээр тасална (#21).
export function startOfUbDay(now: Date): Date {
  const ubMs = now.getTime() + UB_OFFSET_MS;
  return new Date(Math.floor(ubMs / DAY_MS) * DAY_MS - UB_OFFSET_MS);
}
