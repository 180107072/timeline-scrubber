import { createStore } from "zustand/vanilla";

export interface VideoFrame {
  time: number;
  src: string;
}

export interface TickLine {
  sec: number;
  x: number;
  isMajor: boolean;
}

export interface TickLabel {
  key: string;
  left: number;
  anchor: "start" | "middle" | "end";
  text: string;
}

export interface FrameSlot {
  idx: number;
  key: number;
  src: string;
  left: number;
}

export const PADDING = { left: 16, right: 16 };
export const RULER_Y = 48;
export const TICK_BASE = 10;
export const TRI = 6;
export const PLAYHEAD_HIT = 10;
export const SVG_HEIGHT = 130;
export const FRAME_Y = RULER_Y + 4;
export const FRAME_H = SVG_HEIGHT - FRAME_Y - 4;
export const FRAME_NATURAL_W = Math.round(FRAME_H * (160 / 90));
export const LABEL_TOP = RULER_Y - TICK_BASE * 2 - 13;
export const PPS_MIN = 1.5;
export const PPS_MAX = 400;

export function formatTime(seconds: number, showMs: boolean): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (showMs)
    return h > 0 ? `${hh}:${mm}:${ss}.${tenths}` : `${mm}:${ss}.${tenths}`;
  return h > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getTickConfig(pps: number) {
  if (pps >= PPS_MAX)
    return { interval: 0.01, majorEvery: 10, labelEvery: 5, showMs: true };
  if (pps >= 200)
    return { interval: 0.05, majorEvery: 5, labelEvery: 4, showMs: true };
  if (pps >= 80)
    return { interval: 0.1, majorEvery: 10, labelEvery: 5, showMs: true };
  if (pps >= 30)
    return { interval: 0.5, majorEvery: 2, labelEvery: 5, showMs: false };
  if (pps >= 12)
    return { interval: 1, majorEvery: 5, labelEvery: 1, showMs: false };
  if (pps >= 4)
    return { interval: 5, majorEvery: 2, labelEvery: 1, showMs: false };
  if (pps >= PPS_MIN)
    return { interval: 10, majorEvery: 6, labelEvery: 1, showMs: false };
  return { interval: 60, majorEvery: 5, labelEvery: 1, showMs: false };
}

function closestFrame(frames: VideoFrame[], time: number): VideoFrame {
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  if (
    lo > 0 &&
    Math.abs(frames[lo - 1].time - time) < Math.abs(frames[lo].time - time)
  )
    return frames[lo - 1];
  return frames[lo];
}

interface LayoutDerived {
  tickLines: TickLine[];
  tickLabels: TickLabel[];
  frameSlots: FrameSlot[];
  visibleRange: { start: number; end: number };
  desiredStep: number;
}

interface Derived extends LayoutDerived {
  playheadX: number;
}

function computePlayheadX(
  width: number,
  duration: number,
  transform: { k: number; x: number },
  playheadTime: number,
): number {
  const innerWidth = width - PADDING.left - PADDING.right;
  const basePps = innerWidth / Math.max(duration, 0.001);
  return PADDING.left + basePps * playheadTime * transform.k + transform.x;
}

function computeLayout(
  width: number,
  duration: number,
  frames: VideoFrame[],
  transform: { k: number; x: number },
): LayoutDerived {
  const { k, x: tx } = transform;
  const innerWidth = width - PADDING.left - PADDING.right;
  const basePps = innerWidth / Math.max(duration, 0.001);
  const pps = basePps * k;

  const timeToX = (sec: number) => PADDING.left + basePps * sec * k + tx;
  const xMin = (-tx - PADDING.left) / (basePps * k);
  const xMax = (width - tx - PADDING.left) / (basePps * k);

  const { interval, majorEvery, labelEvery, showMs } = getTickConfig(pps);
  const startTick = Math.max(0, Math.floor(xMin / interval) * interval);
  const endTick = Math.min(
    duration,
    Math.ceil(xMax / interval) * interval + interval,
  );
  const estLabelWidth = (duration >= 3600 ? 10 : 7) * 5.5;
  const MIN_LABEL_GAP = estLabelWidth + 10;

  const tickLines: TickLine[] = [];
  const tickLabels: TickLabel[] = [];
  let lastLabelX = -Infinity;

  for (
    let sec = startTick;
    sec <= endTick + 1e-9;
    sec = Math.round((sec + interval) * 1e6) / 1e6
  ) {
    const x = timeToX(sec);
    const majorIdx = Math.round(sec / interval);
    const isMajor = majorIdx % majorEvery === 0;
    const isLabelTick =
      isMajor && Math.round(sec / (interval * majorEvery)) % labelEvery === 0;

    tickLines.push({ sec, x, isMajor });

    if (
      isLabelTick &&
      x - lastLabelX >= MIN_LABEL_GAP &&
      x >= PADDING.left &&
      x <= width - PADDING.right
    ) {
      lastLabelX = x;
      const anchor: TickLabel["anchor"] =
        x < PADDING.left + estLabelWidth / 2
          ? "start"
          : x > width - PADDING.right - estLabelWidth / 2
            ? "end"
            : "middle";
      tickLabels.push({
        key: String(sec),
        left: x,
        anchor,
        text: formatTime(sec, showMs),
      });
    }
  }

  const SEC_PER_SLOT_MIN = FRAME_NATURAL_W / PPS_MAX;

  const secPerSlot = Math.max(duration / 10000, FRAME_NATURAL_W / pps);
  const stride = Math.max(1, Math.round(secPerSlot / SEC_PER_SLOT_MIN));
  const gridSecPerSlot = stride * SEC_PER_SLOT_MIN;

  const firstGridSlot = Math.max(
    0,
    Math.floor(Math.max(0, xMin) / gridSecPerSlot) - 1,
  );
  const firstGridIdx = firstGridSlot * stride;

  const frameSlots: FrameSlot[] = [];
  if (frames.length > 0) {
    for (let i = firstGridIdx; ; i += stride) {
      const slotTime = i * SEC_PER_SLOT_MIN;
      if (slotTime >= duration) break;
      const slotX = timeToX(slotTime) - PADDING.left;
      if (slotX > width) break;
      frameSlots.push({
        idx: i,
        key: i,
        src: closestFrame(frames, slotTime).src,
        left: slotX,
      });
    }
  }

  return {
    tickLines,
    tickLabels,
    frameSlots,
    visibleRange: { start: Math.max(0, xMin), end: Math.min(duration, xMax) },
    desiredStep: gridSecPerSlot,
  };
}

export interface TimelineState extends Derived {
  duration: number;
  frames: VideoFrame[];
  width: number;
  transform: { k: number; x: number };
  playheadTime: number;

  setWidth: (w: number) => void;
  setTransform: (k: number, x: number) => void;
  setDuration: (d: number) => void;
  setFrames: (frames: VideoFrame[]) => void;
  setPlayheadTime: (t: number) => void;
  followPlayhead: (t: number, k: number, x: number) => void;
}

export type TimelineStore = ReturnType<typeof createTimelineStore>;

export function createTimelineStore(initialDuration = 120) {
  return createStore<TimelineState>()((set, get) => {
    function recomputeLayout(
      patch: Partial<
        Pick<
          TimelineState,
          "width" | "duration" | "frames" | "transform" | "playheadTime"
        >
      >,
    ) {
      const s = { ...get(), ...patch };
      const layout = computeLayout(s.width, s.duration, s.frames, s.transform);
      const prevVR = get().visibleRange;
      if (
        prevVR.start === layout.visibleRange.start &&
        prevVR.end === layout.visibleRange.end
      ) {
        layout.visibleRange = prevVR;
      }
      return {
        ...patch,
        ...layout,
        playheadX: computePlayheadX(
          s.width,
          s.duration,
          s.transform,
          s.playheadTime,
        ),
      };
    }

    const initial = {
      duration: initialDuration,
      frames: [] as VideoFrame[],
      width: 800,
      transform: { k: 1, x: 0 },
      playheadTime: 0,
    };

    const initialLayout = computeLayout(
      initial.width,
      initial.duration,
      initial.frames,
      initial.transform,
    );

    return {
      ...initial,
      ...initialLayout,
      playheadX: computePlayheadX(
        initial.width,
        initial.duration,
        initial.transform,
        initial.playheadTime,
      ),

      setWidth: (w) => set(recomputeLayout({ width: w })),
      setTransform: (k, x) => set(recomputeLayout({ transform: { k, x } })),
      setDuration: (d) => set(recomputeLayout({ duration: d })),
      setFrames: (frames) => set(recomputeLayout({ frames })),

      setPlayheadTime: (t) => {
        const s = get();
        set({
          playheadTime: t,
          playheadX: computePlayheadX(s.width, s.duration, s.transform, t),
        });
      },

      followPlayhead: (t, k, x) => {
        const s = get();
        const transform = { k, x };
        const layout = computeLayout(s.width, s.duration, s.frames, transform);
        const prevVR = s.visibleRange;
        if (
          prevVR.start === layout.visibleRange.start &&
          prevVR.end === layout.visibleRange.end
        ) {
          layout.visibleRange = prevVR;
        }
        set({
          playheadTime: t,
          transform,
          ...layout,
          playheadX: computePlayheadX(s.width, s.duration, transform, t),
        });
      },
    };
  });
}
