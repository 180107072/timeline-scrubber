"use client";

import { useEffect, useRef, useCallback } from "react";

import {
  TimelineProvider,
  useTimelineStore,
  useTimelineStoreApi,
} from "./TimelineContext";
import { FrameStrip } from "./FrameStrip";
import { TickLines } from "./TickLines";
import { TimecodeLabels } from "./TimecodeLabels";
import { Playhead } from "./Playhead";
import { useZoomAndDrag } from "./useZoomAndDrag";
import { PADDING, SVG_HEIGHT, type VideoFrame } from "./store";

export interface TimelineScrubberProps {
  duration?: number;
  currentTime?: number;
  isPlaying?: boolean;
  onSeek?: (time: number) => void;
  frames?: VideoFrame[];
  onViewChange?: (start: number, end: number, desiredStep: number) => void;
}

export default function TimelineScrubber(props: TimelineScrubberProps) {
  return (
    <TimelineProvider initialDuration={props.duration}>
      <TimelineRoot {...props} />
    </TimelineProvider>
  );
}

function TimelineRoot({
  duration = 120,
  currentTime = 0,
  isPlaying = false,
  onSeek,
  frames = [],
  onViewChange,
}: TimelineScrubberProps) {
  const store = useTimelineStoreApi();
  const width = useTimelineStore((s) => s.width);
  const visibleRange = useTimelineStore((s) => s.visibleRange);
  const desiredStep = useTimelineStore((s) => s.desiredStep);

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const onSeekRef = useRef(onSeek);
  const onViewChangeRef = useRef(onViewChange);
  onSeekRef.current = onSeek;
  onViewChangeRef.current = onViewChange;

  useEffect(() => {
    store.getState().setDuration(duration);
  }, [duration, store]);
  useEffect(() => {
    store.getState().setFrames(frames);
  }, [frames, store]);

  const followFractionRef = useRef(0.3);

  useEffect(() => {
    if (!isPlaying) return;
    const {
      width: w,
      duration: d,
      transform: { k, x },
    } = store.getState();
    const innerW = w - PADDING.left - PADDING.right;
    const phScreenX = PADDING.left + (innerW / d) * currentTime * k + x;
    followFractionRef.current = Math.max(
      0.05,
      Math.min(0.95, (phScreenX - PADDING.left) / innerW),
    );
  }, [isPlaying]);

  useEffect(() => {
    if (isPlaying) return;
    store.getState().setPlayheadTime(currentTime);
  }, [currentTime, isPlaying, store]);

  useEffect(() => {
    if (!isPlaying) return;
    const {
      width: w,
      duration: d,
      transform: { k },
    } = store.getState();
    const innerW = w - PADDING.left - PADDING.right;
    const targetX =
      innerW * followFractionRef.current - (innerW / d) * currentTime * k;
    const clampedX = Math.min(0, Math.max(innerW * (1 - k), targetX));
    store.getState().followPlayhead(currentTime, k, clampedX);
  }, [currentTime, isPlaying, store]);

  useEffect(() => {
    if (!onViewChangeRef.current) return;
    const timer = setTimeout(() => {
      onViewChangeRef.current?.(
        visibleRange.start,
        visibleRange.end,
        desiredStep,
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [visibleRange, desiredStep]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) =>
      store.getState().setWidth(entries[0].contentRect.width),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [store]);

  const isDraggingPlayheadRef = useZoomAndDrag({
    svgRef,
    store,
    duration,
    onSeekRef,
    followFractionRef,
  });

  const handleSvgClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (isDraggingPlayheadRef.current) return;
      if ((e.target as Element).closest(".playhead-group")) return;
      const svg = svgRef.current;
      if (!svg) return;

      const rect = svg.getBoundingClientRect();
      const { width: w, duration: d, transform } = store.getState();
      const innerW = w - PADDING.left - PADDING.right;
      const bPps = innerW / d;
      const sec =
        (e.clientX - rect.left - PADDING.left - transform.x) /
        (bPps * transform.k);
      const t = Math.max(0, Math.min(d, sec));
      store.getState().setPlayheadTime(t);
      onSeekRef.current?.(t);
    },
    [store, isDraggingPlayheadRef],
  );

  return (
    <div
      ref={containerRef}
      className="w-full select-none"
      style={{
        position: "relative",
        height: SVG_HEIGHT,
        background: "#f5f5f5",
      }}
    >
      <FrameStrip />

      <svg
        role="graphics-symbol"
        ref={svgRef}
        width={width}
        height={SVG_HEIGHT}
        onClick={handleSvgClick}
        onKeyDown={() => {}}
        style={{ position: "absolute", top: 0, left: 0, cursor: "crosshair" }}
      >
        <title>Scrubber</title>
        <TickLines />
        <Playhead />
      </svg>

      <TimecodeLabels />
    </div>
  );
}
