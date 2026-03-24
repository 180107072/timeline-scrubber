"use client";

import { useTimelineStore } from "./TimelineContext";
import { TRI, PLAYHEAD_HIT, SVG_HEIGHT } from "./store";

export function Playhead() {
  const x = useTimelineStore((s) => s.playheadX);

  return (
    <g
      className="playhead-group shadow-md shadow-black"
      style={{ cursor: "ew-resize" }}
    >
      <line
        className="playhead-line"
        x1={x}
        x2={x}
        y1={0}
        y2={SVG_HEIGHT}
        stroke="#e87722"
        strokeWidth={1.5}
        pointerEvents="none"
      />
      <polygon
        className="playhead-tri"
        points={`${x - TRI},0 ${x + TRI},0 ${x},${TRI * 1.4}`}
        fill="#e87722"
        pointerEvents="none"
      />
      <rect
        className="playhead-hit"
        x={x - PLAYHEAD_HIT}
        y={0}
        width={PLAYHEAD_HIT * 2}
        height={SVG_HEIGHT}
        fill="transparent"
      />
    </g>
  );
}
