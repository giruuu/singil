export type Box = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };
type Insets = { top: number; bottom: number; left: number; right: number };

const EDGE = 16;
const GAP = 20;
const NARROWEST = 240;
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

/**
 * Where a tooltip goes: below the spot, else above it, else beside it. When
 * nothing `fits` it stays on screen, because its buttons must be reachable.
 */
export function place(spot: Box, tip: Size, screen: Size, insets: Insets) {
  const left = insets.left + EDGE;
  const right = screen.width - insets.right - EDGE;
  const top = insets.top + EDGE;
  const bottom = screen.height - insets.bottom - EDGE;
  const width = Math.min(right - left, 380);
  const center = spot.x + spot.width / 2;
  const x = clamp(center - width / 2, left, right - width);
  // Keeps the arrow off the tooltip’s round corners.
  const arrow = clamp(center - x, 28, width - 28);
  const below = spot.y + spot.height + GAP;
  const above = spot.y - GAP - tip.height;
  if (below + tip.height <= bottom)
    return { x, y: below, width, arrow: { x: arrow, up: true }, fits: true };
  if (above >= top)
    return { x, y: above, width, arrow: { x: arrow, up: false }, fits: true };
  const middle = Math.max(
    top,
    Math.min(spot.y + (spot.height - tip.height) / 2, bottom - tip.height),
  );
  const after = spot.x + spot.width + GAP;
  const before = spot.x - GAP;
  if (right - after >= NARROWEST)
    return {
      x: after,
      y: middle,
      width: Math.min(width, right - after),
      fits: true,
    };
  if (before - left >= NARROWEST) {
    const room = Math.min(width, before - left);
    return { x: before - room, y: middle, width: room, fits: true };
  }
  return { x, y: Math.max(top, bottom - tip.height), width, fits: false };
}
