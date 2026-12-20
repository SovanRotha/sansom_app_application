const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Such as 1,250.5, the same on every phone. */
export function formatNumber(value: number, minimumDecimals = 0, maximumDecimals = Math.max(minimumDecimals, 2)): string {
  const [whole, cents = ""] = Math.abs(value).toFixed(maximumDecimals).split(".");
  const decimals = cents.replace(/0+$/, "").padEnd(minimumDecimals, "0");
  const digits = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (decimals ? `.${decimals}` : "");
  return value < 0 && Number(digits.replace(/[,.]/g, "")) > 0 ? `−${digits}` : digits;
}

/** Such as 1.3K or 2M. */
export function shortNumber(value: number): string {
  const size = Math.abs(value);
  if (size < 1000) return formatNumber(value, 0, 0);
  const [divisor, unit] = size < 1_000_000 ? [1000, "K"] : size < 1_000_000_000 ? [1_000_000, "M"] : [1_000_000_000, "B"];
  return `${formatNumber(value / divisor, 0, size / divisor < 100 ? 1 : 0)}${unit}`;
}

/** Such as 20 Dec. */
export function dayMonth(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function shortMonth(month: number): string {
  return MONTHS[month];
}

/** Such as Today, Yesterday or Wed, 9 Dec 2026. */
export function dayTitle(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - date.getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const year = date.getFullYear() === now.getFullYear() ? "" : ` ${date.getFullYear()}`;
  return `${WEEKDAYS[date.getDay()]}, ${dayMonth(date)}${year}`;
}

/** Such as 20 Dec 2026, 14:05. */
export function dateAndTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${dayMonth(date)} ${date.getFullYear()}, ${time}`;
}
