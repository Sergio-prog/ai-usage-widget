import { Easing, interpolate } from "remotion";

const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const SMOOTH = Easing.bezier(0.65, 0, 0.35, 1);
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export function ease(frame: number, start: number, duration: number, from = 0, to = 1): number {
  return interpolate(frame, [start, start + duration], [from, to], { ...CLAMP, easing: EXPO_OUT });
}

export function glide(frame: number, start: number, duration: number, from = 0, to = 1): number {
  return interpolate(frame, [start, start + duration], [from, to], { ...CLAMP, easing: SMOOTH });
}

export function bounce(
  frame: number,
  start: number,
  duration: number,
  from = 0,
  to = 1,
  damping = 13,
): number {
  return interpolate(frame, [start, start + duration], [from, to], {
    ...CLAMP,
    easing: Easing.spring({ damping }),
  });
}

export function linear(frame: number, start: number, duration: number, from = 0, to = 1): number {
  return interpolate(frame, [start, start + duration], [from, to], CLAMP);
}

export function between(frame: number, start: number, end: number): boolean {
  return frame >= start && frame < end;
}
