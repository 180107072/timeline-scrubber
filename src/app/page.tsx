/** biome-ignore-all lint/a11y/noStaticElementInteractions: blabla */
/** biome-ignore-all lint/a11y/noSvgWithoutTitle: blabla */
/** biome-ignore-all lint/a11y/useMediaCaption: blabla */

"use client";

import type { VideoFrame } from "@/components/timeline/store";
import TimelineScrubber from "@/components/timeline/TimelineScrubber";
import { extractFrames, extractFramesAtTimes } from "@/utils/extract-frames";
import { useState, useEffect, useRef, useCallback } from "react";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rafRef = useRef<number | null>(null);
  const extractionRef = useRef<AbortController | null>(null);
  const zoomExtractionRef = useRef<AbortController | null>(null);

  const requestedRef = useRef<Set<string>>(new Set());

  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [duration, setDuration] = useState(120);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [frames, setFrames] = useState<VideoFrame[]>([]);

  const startRaf = useCallback(() => {
    const tick = () => {
      if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const loadFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    setVideoSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setCurrentTime(0);
    setIsPlaying(false);
    setFrames([]);
    requestedRef.current.clear();
    zoomExtractionRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!videoSrc || duration <= 0) return;

    extractionRef.current?.abort();
    const ac = new AbortController();
    extractionRef.current = ac;
    setFrames([]);
    requestedRef.current.clear();

    extractFrames(videoSrc, duration, ac.signal, (newFrames) => {
      for (const f of newFrames) requestedRef.current.add(f.time.toFixed(3));
      setFrames(newFrames);
    }).catch(() => {});

    return () => ac.abort();
  }, [videoSrc, duration]);

  const handleViewChange = useCallback(
    (start: number, end: number, desiredStep: number) => {
      if (!videoSrc) return;

      const needed: number[] = [];
      for (let t = start; t <= end + desiredStep / 2; t += desiredStep) {
        const clamped = Math.min(t, duration - 0.001);
        const key = clamped.toFixed(3);
        if (!requestedRef.current.has(key)) {
          needed.push(clamped);
        }
      }
      if (needed.length === 0) return;

      zoomExtractionRef.current?.abort();
      const ac = new AbortController();
      zoomExtractionRef.current = ac;

      extractFramesAtTimes(videoSrc, needed, ac.signal, (frame) => {
        requestedRef.current.add(frame.time.toFixed(3));
        setFrames((prev) => {
          const next = [...prev, frame];
          next.sort((a, b) => a.time - b.time);
          return next;
        });
      }).catch(() => {});
    },
    [videoSrc, duration],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };
  const handleDragLeave = () => setIsDraggingOver(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith("video/")) loadFile(file);
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      setCurrentTime(0);
    }
  };
  const handlePlay = () => {
    setIsPlaying(true);
    startRaf();
  };
  const handlePause = () => {
    setIsPlaying(false);
    stopRaf();
    if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
  };
  const handleEnded = () => {
    setIsPlaying(false);
    stopRaf();
  };

  const handleSeek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || !videoSrc) return;
    if (v.paused) v.play();
    else v.pause();
  };

  useEffect(
    () => () => {
      if (videoSrc) URL.revokeObjectURL(videoSrc);
      stopRaf();
      extractionRef.current?.abort();
      zoomExtractionRef.current?.abort();
    },
    [videoSrc, stopRaf],
  );

  return (
    <main className="min-h-screen bg-[#f5f5f5] flex flex-col items-center justify-center gap-6 p-8">
      <div className="w-full max-w-4xl flex flex-col gap-4">
        <h1 className="text-sm font-mono text-gray-500 uppercase tracking-widest">
          Video Timeline Scrubber
        </h1>

        <div
          className={`w-full aspect-video bg-black rounded-lg overflow-hidden relative flex items-center justify-center transition-all ${
            isDraggingOver ? "ring-2 ring-orange-400 ring-offset-2" : ""
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {videoSrc ? (
            <video
              className="w-full h-full object-contain"
              ref={videoRef}
              src={videoSrc}
              onLoadedMetadata={handleLoadedMetadata}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={handleEnded}
              onClick={togglePlay}
              style={{ cursor: "pointer" }}
            />
          ) : (
            <button
              className="flex flex-col items-center gap-3 text-white/40 hover:text-white/70 transition-colors"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="font-mono text-sm">
                Drop video here or click to open
              </span>
              <span className="font-mono text-xs opacity-60">
                MP4, MOV, WebM, MKV…
              </span>
            </button>
          )}
          {isDraggingOver && (
            <div className="absolute inset-0 bg-orange-500/10 flex items-center justify-center pointer-events-none">
              <span className="font-mono text-white text-sm bg-orange-500/80 px-4 py-2 rounded">
                Drop to load
              </span>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="w-full rounded-lg overflow-hidden border border-gray-200">
          <TimelineScrubber
            duration={duration}
            currentTime={currentTime}
            isPlaying={isPlaying}
            onSeek={handleSeek}
            frames={frames}
            onViewChange={handleViewChange}
          />
        </div>

        <div className="flex items-center gap-4 font-mono text-sm text-gray-600">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!videoSrc}
            className="px-4 py-1.5 border border-gray-300 rounded hover:bg-gray-100 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-1.5 border border-gray-300 rounded hover:bg-gray-100 transition-colors"
          >
            Open file
          </button>

          <span className="tabular-nums">{formatTime(currentTime)}</span>
          <span className="text-gray-400">/ {formatTime(duration)}</span>
        </div>
      </div>
    </main>
  );
}
