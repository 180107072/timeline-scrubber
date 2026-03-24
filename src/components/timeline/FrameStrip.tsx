"use client";

import { PADDING, FRAME_Y, FRAME_H, FRAME_NATURAL_W } from "./store";
import { useTimelineStore } from "./TimelineContext";
import Image from "next/image";

export function FrameStrip() {
  const { width, slots } = useTimelineStore((s) => ({
    width: s.width,
    slots: s.frameSlots,
  }));

  return (
    <div
      className="absolute bg-black rounded-md overflow-hidden"
      style={{
        top: FRAME_Y,
        height: FRAME_H,
        left: PADDING.left,
        width: width - PADDING.left - PADDING.right,
      }}
    >
      {slots.map((slot) => (
        <Image
          key={slot.key}
          src={slot.src}
          alt={slot.src}
          width={FRAME_NATURAL_W}
          height={FRAME_H}
          style={{
            position: "absolute",
            left: slot.left,
          }}
        />
      ))}
    </div>
  );
}
