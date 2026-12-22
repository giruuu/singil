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
