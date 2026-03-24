"use client";

import { useEffect, useRef } from "react";
import { zoom } from "d3-zoom";
import { select } from "d3-selection";

import { PADDING, PPS_MAX, type TimelineStore } from "./store";

interface Options {
  svgRef: React.RefObject<SVGSVGElement | null>;
  store: TimelineStore;
  duration: number;
  onSeekRef: React.RefObject<((time: number) => void) | undefined>;
  followFractionRef: React.MutableRefObject<number>;
}

export function useZoomAndDrag({
  svgRef,
  store,
  duration,
  onSeekRef,
  followFractionRef,
}: Options): React.RefObject<boolean> {
  const isDraggingPlayheadRef = useRef(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    store.getState().setTransform(1, 0);

    const innerW = store.getState().width - PADDING.left - PADDING.right;
    const maxScale = PPS_MAX / (innerW / duration);

    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, maxScale])
      .filter(() => !isDraggingPlayheadRef.current)
      .on("zoom", (event) => {
        const { width: w, duration: d, playheadTime } = store.getState();
        const iW = w - PADDING.left - PADDING.right;
        const { k } = event.transform;
        const x = Math.min(0, Math.max(iW * (1 - k), event.transform.x));
        store.getState().setTransform(k, x);
        const basePps = iW / d;
        const phScreenX = PADDING.left + basePps * playheadTime * k + x;
        followFractionRef.current = Math.max(
          0.05,
          Math.min(0.95, (phScreenX - PADDING.left) / iW),
        );
      });

    select(svg).call(zoomBehavior);

    let lastClientX = 0;
    let edgeScrollRaf = 0;

    const EDGE_ZONE = 48;
    const MAX_SCROLL_SPEED = 12;

    const edgeScrollTick = () => {
      if (!isDraggingPlayheadRef.current) return;
      const rect = svg.getBoundingClientRect();
      const { width: w, duration: d, transform } = store.getState();
      const iW = w - PADDING.left - PADDING.right;
      const bPps = iW / d;

      const leftDist = lastClientX - (rect.left + PADDING.left);
      const rightDist = rect.left + w - PADDING.right - lastClientX;
      let scrollDelta = 0;
      if (leftDist < EDGE_ZONE)
        scrollDelta = (leftDist / EDGE_ZONE - 1) * MAX_SCROLL_SPEED;
      else if (rightDist < EDGE_ZONE)
        scrollDelta = (1 - rightDist / EDGE_ZONE) * MAX_SCROLL_SPEED;

      if (scrollDelta !== 0) {
        const { k } = transform;
        const newX = Math.min(
          0,
          Math.max(iW * (1 - k), transform.x - scrollDelta),
        );
        store.getState().setTransform(k, newX);
        const { transform: t2 } = store.getState();
        const sec =
          (lastClientX - rect.left - PADDING.left - t2.x) / (bPps * t2.k);
        const time = Math.max(0, Math.min(d, sec));
        store.getState().setPlayheadTime(time);
        onSeekRef.current?.(time);
      }

      edgeScrollRaf = requestAnimationFrame(edgeScrollTick);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".playhead-group")) return;
      isDraggingPlayheadRef.current = true;
      lastClientX = e.clientX;
      svg.setPointerCapture(e.pointerId);
      svg.style.cursor = "ew-resize";
      edgeScrollRaf = requestAnimationFrame(edgeScrollTick);
      e.stopPropagation();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingPlayheadRef.current) return;
      lastClientX = e.clientX;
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
    };

    const onPointerUp = () => {
      if (!isDraggingPlayheadRef.current) return;
      isDraggingPlayheadRef.current = false;
      cancelAnimationFrame(edgeScrollRaf);
      svg.style.cursor = "";
    };

    svg.addEventListener("pointerdown", onPointerDown, { capture: true });
    svg.addEventListener("pointermove", onPointerMove);
    svg.addEventListener("pointerup", onPointerUp);
    svg.addEventListener("pointercancel", onPointerUp);

    return () => {
      select(svg).on(".zoom", null);
      cancelAnimationFrame(edgeScrollRaf);
      svg.removeEventListener("pointerdown", onPointerDown, { capture: true });
      svg.removeEventListener("pointermove", onPointerMove);
      svg.removeEventListener("pointerup", onPointerUp);
      svg.removeEventListener("pointercancel", onPointerUp);
    };
  }, [store, duration]);

  return isDraggingPlayheadRef;
}
