"use client";

import { useTimelineStore } from "./TimelineContext";
import { RULER_Y, TICK_BASE } from "./store";

export function TickLines() {
  const tickLines = useTimelineStore((s) => s.tickLines);

  return (
    <g>
      {tickLines.map((tick) => (
        <line
          key={tick.sec}
          x1={tick.x}
          x2={tick.x}
          y1={RULER_Y - (tick.isMajor ? TICK_BASE * 2 : TICK_BASE)}
          y2={RULER_Y}
          stroke="#444"
          strokeWidth={tick.isMajor ? 1.5 : 0.8}
          opacity={tick.isMajor ? 0.8 : 0.4}
        />
      ))}
    </g>
  );
}
