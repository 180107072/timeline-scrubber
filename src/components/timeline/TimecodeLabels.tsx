"use client";

import { useTimelineStore } from "./TimelineContext";
import { LABEL_TOP, SVG_HEIGHT } from "./store";

const anchorToTransform: Record<"start" | "middle" | "end", string> = {
  start: "none",
  middle: "translateX(-50%)",
  end: "translateX(-100%)",
};

export function TimecodeLabels() {
  const tickLabels = useTimelineStore((s) => s.tickLabels);

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: SVG_HEIGHT,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {tickLabels.map((label) => (
        <span
          key={label.key}
          style={{
            position: "absolute",
            top: LABEL_TOP,
            left: label.left,
            transform: anchorToTransform[label.anchor],
            fontSize: 9,
            fontFamily: "monospace",
            color: "#555",
            whiteSpace: "nowrap",
          }}
        >
          {label.text}
        </span>
      ))}
    </div>
  );
}
