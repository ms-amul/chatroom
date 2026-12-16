'use client';

export function PlayingCard({
  rank,
  suit,
  hidden = false,
  compact = false,
}: {
  rank: string;
  suit: string;
  hidden?: boolean;
  compact?: boolean;
}) {
  const normalizedSuit = suit.replace('\uFE0F', '');
  const isRed = normalizedSuit === '♥' || normalizedSuit === '♦';

  if (hidden) {
    return (
      <div
        className={`card-deal-in relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-[5px] border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] shadow-md ${
          compact ? 'h-12 w-8 sm:h-14 sm:w-10' : 'h-20 w-14 sm:h-24 sm:w-16'
        }`}
      >
        <div
          className="h-[84%] w-[82%] rounded-[3px] border border-[var(--gz-accent-border)] opacity-80"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, var(--gz-accent-soft) 0px, var(--gz-accent-soft) 4px, transparent 4px, transparent 8px)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`card-deal-in relative flex shrink-0 select-none flex-col justify-between overflow-hidden rounded-[5px] border bg-white shadow-md dark:border-slate-200/80 ${
        isRed ? 'text-rose-600' : 'text-slate-900'
      } ${compact ? 'h-12 w-8 p-1 sm:h-14 sm:w-10 sm:p-1.5' : 'h-20 w-14 p-1.5 sm:h-24 sm:w-16 sm:p-2'}`}
    >
      <div className={`flex flex-col items-center self-start leading-none ${compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px] sm:text-xs'}`}>
        <span className="font-extrabold tracking-tight">{rank}</span>
        <span>{normalizedSuit}</span>
      </div>
      <div className={`self-center leading-none ${compact ? 'text-sm sm:text-base' : 'text-xl sm:text-2xl'}`}>
        {normalizedSuit}
      </div>
      <div className={`flex rotate-180 flex-col items-center self-end leading-none ${compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px] sm:text-xs'}`}>
        <span className="font-extrabold tracking-tight">{rank}</span>
        <span>{normalizedSuit}</span>
      </div>
    </div>
  );
}
