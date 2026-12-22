export function shortDate(time: number, now: Date) {
  const date = new Date(time);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}
export function dayLabel(time: number, now: Date) {
  const date = new Date(time);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
  return weekday + ", " + shortDate(time, now);
}
/** Date and time together, without the year when `now` makes it obvious. */
export function dateTime(time: number, now?: Date) {
  const date = new Date(time);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now?.getFullYear() && { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}
export const clock = (time: number) =>
  new Date(time).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
