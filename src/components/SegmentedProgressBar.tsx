'use client';

interface SegmentedProgressBarProps {
  percent: number;
  segments?: number;
  /** 'threshold' colors <75% emerald, 75-85% amber, >85% crimson. 'lime' uses #D9F93E. 'orchid' uses #E879F9. */
  tone?: 'threshold' | 'lime' | 'orchid' | 'rose';
  size?: 'sm' | 'md';
  darkTrack?: boolean;
  label?: string;
}

export function SegmentedProgressBar({
  percent,
  segments = 14,
  tone = 'threshold',
  size = 'md',
  darkTrack = false,
  label,
}: SegmentedProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const filledCount = Math.round((clamped / 100) * segments);

  let activeClass = 'bg-emerald-500';
  if (tone === 'threshold') {
    if (clamped > 85) activeClass = 'bg-rose-500';
    else if (clamped >= 75) activeClass = 'bg-amber-500';
    else activeClass = 'bg-emerald-500';
  } else if (tone === 'lime') {
    activeClass = 'bg-[#D9F93E]';
  } else if (tone === 'orchid') {
    activeClass = 'bg-[#E879F9]';
  } else if (tone === 'rose') {
    activeClass = 'bg-rose-500';
  }

  const emptyClass = darkTrack ? 'bg-white/10' : 'bg-slate-200 dark:bg-white/15';
  const hClass = size === 'sm' ? 'h-1.5' : 'h-2.5';

  return (
    <div
      className="flex items-center gap-[2px] w-full"
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? `${Math.round(clamped)}%`}
    >
      {Array.from({ length: segments }, (_, idx) => (
        <span
          key={idx}
          className={`flex-1 ${hClass} rounded-[2px] transition-colors ${
            idx < filledCount ? activeClass : emptyClass
          }`}
        />
      ))}
    </div>
  );
}
