import type { VideoFrame } from "@/components/timeline/store";

export async function extractFrames(
  src: string,
  duration: number,
  signal: AbortSignal,
  onProgress: (frames: VideoFrame[]) => void,
) {
  const count = Math.min(100, Math.max(10, Math.ceil(duration / 2)));
  const step = duration / count;

  const video = document.createElement("video");
  video.src = src;
  video.muted = true;
  video.preload = "metadata";
  await new Promise<void>((res, rej) => {
    video.addEventListener("loadedmetadata", () => res(), { once: true });
    video.addEventListener("error", () => rej(new Error("video error")), {
      once: true,
    });
    video.load();
  });
  if (signal.aborted) return;

  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const ctx = canvas.getContext("2d");

  if (!ctx) return;

  const accumulated: VideoFrame[] = [];

  for (let i = 0; i < count; i++) {
    if (signal.aborted) break;
    const time = Math.min(i * step, duration - 0.001);
    video.currentTime = time;
    await new Promise<void>((res) =>
      video.addEventListener("seeked", () => res(), { once: true }),
    );
    if (signal.aborted) break;
    try {
      ctx.drawImage(video, 0, 0, 160, 90);
      accumulated.push({ time, src: canvas.toDataURL("image/jpeg", 0.6) });
    } catch {
      // skip failed frame
    }
    if ((i + 1) % 10 === 0 || i === count - 1) {
      onProgress([...accumulated]);
    }
  }
  video.src = "";
}

export async function extractFramesAtTimes(
  src: string,
  times: number[],
  signal: AbortSignal,
  onFrame: (frame: VideoFrame) => void,
) {
  if (times.length === 0) return;
  const video = document.createElement("video");
  video.src = src;
  video.muted = true;
  video.preload = "metadata";
  await new Promise<void>((res, rej) => {
    video.addEventListener("loadedmetadata", () => res(), { once: true });
    video.addEventListener("error", () => rej(new Error("video error")), {
      once: true,
    });
    video.load();
  });
  if (signal.aborted) return;

  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  for (const time of times) {
    if (signal.aborted) break;
    video.currentTime = time;
    await new Promise<void>((res) =>
      video.addEventListener("seeked", () => res(), { once: true }),
    );
    if (signal.aborted) break;
    try {
      ctx.drawImage(video, 0, 0, 160, 90);
      onFrame({ time, src: canvas.toDataURL("image/jpeg", 0.6) });
    } catch {
      // skip
    }
  }
  video.src = "";
}
