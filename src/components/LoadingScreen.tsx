'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

interface LoadingScreenProps {
  visible: boolean;
  theme: 'light' | 'dark';
  /** Fired once all 12 segments reach 100% AND the 1.8s completion hold finishes */
  onSequenceComplete?: () => void;
  /** Optional custom media source override (defaults to /loading-logo.png with SVG fallback) */
  logoSrc?: string;
}

const PROGRESS_SEGMENTS = 12;
const SEGMENT_STEP_MS = 150;
const COMPLETION_HOLD_MS = 1800;

const LOADING_MESSAGES = [
  'Calibrating floor blueprint',
  'Syncing live FIFO stack queues',
  'Verifying role permissions',
  'Mapping dock schedules',
  'Connecting floor zones',
  'Analysing warehouse health metrics',
] as const;

export function LoadingScreen({
  visible,
  theme,
  onSequenceComplete,
  logoSrc = '/loading-logo.png',
}: LoadingScreenProps) {
  const [customAssetMissing, setCustomAssetMissing] = useState(false);
  const [unmounted, setUnmounted] = useState(false);
  const [startOffset, setStartOffset] = useState(0);
  const [progressTick, setProgressTick] = useState(0);

  const onCompleteRef = useRef(onSequenceComplete);
  useEffect(() => {
    onCompleteRef.current = onSequenceComplete;
  }, [onSequenceComplete]);

  // Run 0 -> 12 segment sweep once on mount, then hold visibly at 100% for 1.8s before notifying parent
  useEffect(() => {
    const initRaf = window.requestAnimationFrame(() => {
      try {
        const key = 'warehouse-loading-seed-v1';
        const prev = Number(window.localStorage.getItem(key) ?? '0');
        const nextOffset = Number.isFinite(prev)
          ? (prev + 1) % LOADING_MESSAGES.length
          : 0;
        window.localStorage.setItem(key, String(nextOffset));
        setStartOffset(nextOffset);
      } catch {
        setStartOffset(Math.floor(Math.random() * LOADING_MESSAGES.length));
      }
    });

    let holdTimeoutId: number | null = null;
    const intervalId = window.setInterval(() => {
      setProgressTick((prev) => {
        if (prev >= PROGRESS_SEGMENTS) return PROGRESS_SEGMENTS;
        const next = prev + 1;
        if (next === PROGRESS_SEGMENTS) {
          window.clearInterval(intervalId);
          holdTimeoutId = window.setTimeout(() => {
            onCompleteRef.current?.();
          }, COMPLETION_HOLD_MS);
        }
        return next;
      });
    }, SEGMENT_STEP_MS);

    return () => {
      window.cancelAnimationFrame(initRaf);
      window.clearInterval(intervalId);
      if (holdTimeoutId !== null) {
        window.clearTimeout(holdTimeoutId);
      }
    };
  }, []);

  if (unmounted && !visible) return null;

  const isDark = theme === 'dark';
  const filledSegments = !visible
    ? PROGRESS_SEGMENTS
    : Math.max(0, Math.min(PROGRESS_SEGMENTS, progressTick));

  // Cycle subtitle lines smoothly in sync with every 2 segments of bar progress
  const messageStep = Math.floor(Math.max(0, filledSegments - 1) / 2);
  const currentMessage =
    LOADING_MESSAGES[(startOffset + messageStep) % LOADING_MESSAGES.length];

  const isComplete = !visible || filledSegments >= PROGRESS_SEGMENTS;
  const statusText = isComplete
    ? 'Ready'
    : filledSegments >= 5
      ? 'Syncing'
      : 'Connecting';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Initializing WarehouseCRM+"
      onTransitionEnd={() => {
        if (!visible) setUnmounted(true);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      } ${
        isDark
          ? 'bg-[#1A171A] text-[#F9FAFB]'
          : 'bg-[#F3F4F6] text-[#1A171A]'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl border p-8 sm:p-10 shadow-xl flex flex-col items-center text-center gap-6 transition-colors ${
          isDark
            ? 'bg-[#262326] border-[#332F33]'
            : 'bg-white border-[#E5E7EB]'
        }`}
      >
        {/* Centerpiece Media Slot: Swap /public/loading-logo.png (or GIF/Lottie) or use animated WarehouseCRM+ emblem */}
        <div
          className={`relative flex h-24 w-24 items-center justify-center rounded-2xl border shadow-sm overflow-hidden ${
            isDark
              ? 'bg-[#1A171A] border-[#332F33]'
              : 'bg-[#F3F4F6] border-[#E5E7EB]'
          }`}
        >
          {!customAssetMissing ? (
            <Image
              src={logoSrc}
              alt="WarehouseCRM+ emblem"
              width={88}
              height={88}
              unoptimized
              priority
              onError={() => setCustomAssetMissing(true)}
              className="h-20 w-20 object-contain"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute h-16 w-16 rounded-2xl bg-[#D9F93E]/25 animate-ping"
                style={{ animationDuration: '2.2s' }}
              />
              <svg
                viewBox="0 0 64 64"
                className="relative h-14 w-14"
                aria-hidden="true"
              >
                <rect
                  x="6"
                  y="6"
                  width="52"
                  height="52"
                  rx="14"
                  fill="#1A171A"
                  stroke="#D9F93E"
                  strokeWidth="2.2"
                />
                <path
                  d="M32 14L47 22.5L32 31L17 22.5L32 14Z"
                  fill="#D9F93E"
                />
                <path
                  d="M17 26.5L31 34.5V48.5L17 40.5V26.5Z"
                  fill="#F9FAFB"
                  fillOpacity="0.92"
                />
                <path
                  d="M47 26.5L33 34.5V48.5L47 40.5V26.5Z"
                  fill="#D9F93E"
                  fillOpacity="0.65"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Brand Typography */}
        <div className="space-y-1.5 min-h-[64px]">
          <div className="inline-flex items-center gap-2">
            <h1
              className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                isDark ? 'text-[#F9FAFB]' : 'text-[#1A171A]'
              }`}
            >
              WarehouseCRM+
            </h1>
            <span className="rounded-full bg-[#D9F93E] px-2.5 py-0.5 font-display text-xs font-bold text-[#1A171A]">
              v1.0
            </span>
          </div>
          <p
            key={currentMessage}
            className={`text-sm leading-relaxed transition-opacity duration-300 ${
              isDark ? 'text-[#9CA3AF]' : 'text-[#4B5563]'
            }`}
          >
            {currentMessage}
          </p>
        </div>

        {/* Sleek Fluorescent Lime 0% -> 100% Segmented Progress Bar */}
        <div className="w-full space-y-2">
          <div
            className="flex items-center gap-1 w-full"
            role="progressbar"
            aria-valuenow={Math.round((filledSegments / PROGRESS_SEGMENTS) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Loading progress"
          >
            {Array.from({ length: PROGRESS_SEGMENTS }, (_, idx) => {
              const isFilled = idx < filledSegments;
              const isLeading =
                visible &&
                filledSegments > 0 &&
                filledSegments < PROGRESS_SEGMENTS &&
                idx === filledSegments - 1;
              return (
                <span
                  key={idx}
                  className={`flex-1 h-2.5 rounded-[3px] transition-all duration-150 ${
                    isFilled
                      ? isLeading
                        ? 'bg-[#D9F93E] animate-pulse shadow-[0_0_10px_rgba(217,249,62,0.85)] scale-y-110'
                        : 'bg-[#D9F93E]'
                      : isDark
                        ? 'bg-white/10'
                        : 'bg-slate-200'
                  }`}
                />
              );
            })}
          </div>
          <div
            className={`flex items-center justify-between text-xs font-tabular ${
              isDark ? 'text-[#9CA3AF]' : 'text-[#4B5563]'
            }`}
          >
            <span>Firebase Auth · Firestore</span>
            <span
              className={`font-semibold transition-colors ${
                isDark ? 'text-[#D9F93E]' : 'text-[#1A171A]'
              }`}
            >
              {statusText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
