'use client';

export function SidebarListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-1.5 py-1" aria-label="Loading conversations" role="status">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex min-h-[42px] items-center gap-2.5 rounded-[10px] px-2 py-1.5"
        >
          <span className="h-8 w-8 shrink-0 animate-pulse rounded-[10px] bg-[var(--surface-secondary)]" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <span
              className="block h-3 animate-pulse rounded-md bg-[var(--surface-secondary)]"
              style={{ width: `${52 + ((i * 19) % 34)}%` }}
            />
            <span
              className="block h-2.5 animate-pulse rounded-md bg-[var(--surface-secondary)]/70"
              style={{ width: `${34 + ((i * 13) % 28)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RoomListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-1.5 py-1" aria-label="Loading rooms" role="status">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-2 rounded-[10px] border border-transparent px-2 py-1.5"
        >
          <span className="h-7 w-7 shrink-0 animate-pulse rounded-[8px] bg-[var(--surface-secondary)]" />
          <div className="min-w-0 flex-1 space-y-1">
            <span
              className="block h-3 animate-pulse rounded-md bg-[var(--surface-secondary)]"
              style={{ width: `${46 + ((i * 17) % 32)}%` }}
            />
            <span
              className="block h-2.5 animate-pulse rounded-md bg-[var(--surface-secondary)]/70"
              style={{ width: `${60 + ((i * 11) % 25)}%` }}
            />
          </div>
          <span className="h-5 w-7 shrink-0 animate-pulse rounded-[6px] bg-[var(--surface-secondary)]" />
        </div>
      ))}
    </div>
  );
}

export function MessageThreadSkeleton() {
  const rows = [
    { mine: false, width: '58%' },
    { mine: true, width: '46%' },
    { mine: false, width: '72%' },
    { mine: false, width: '42%' },
    { mine: true, width: '62%' },
  ];
  return (
    <div className="space-y-3.5 py-2" aria-label="Loading messages" role="status">
      {rows.map((row, idx) => (
        <div key={idx} className={`flex items-start gap-2.5 ${row.mine ? 'justify-end' : 'justify-start'}`}>
          {!row.mine && <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[var(--surface-secondary)]" />}
          <div className={`flex max-w-[74%] flex-col gap-1.5 ${row.mine ? 'items-end' : 'items-start'}`} style={{ width: row.width }}>
            {!row.mine && <span className="h-2.5 w-20 animate-pulse rounded bg-[var(--surface-secondary)]" />}
            <span
              className={`block h-10 w-full animate-pulse rounded-2xl border border-[var(--glass-border)] ${
                row.mine ? 'rounded-br-md bg-[var(--accent-soft)]' : 'rounded-bl-md bg-[var(--surface-secondary)]'
              }`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChatShellSkeleton() {
  return (
    <main className="chat-shell flex h-[100dvh] overflow-hidden bg-[var(--background)] text-[var(--text-primary)]">
      <aside className="chat-sidebar hidden w-[292px] shrink-0 flex-col rounded-r-[16px] border-r md:flex">
        <header className="relative flex shrink-0 items-center justify-between gap-2 overflow-hidden rounded-tr-[16px] py-3 pl-3 pr-12">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 p-0.5">
            <span className="h-10 w-10 shrink-0 animate-pulse rounded-[12px] bg-[var(--surface-secondary)]" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="block h-3.5 w-24 animate-pulse rounded-md bg-[var(--surface-secondary)]" />
              <span className="block h-2.5 w-14 animate-pulse rounded-md bg-[var(--surface-secondary)]/70" />
            </div>
          </div>
          <span className="absolute right-0 top-1/2 h-9 w-10 -translate-y-1/2 rounded-l-full bg-red-600/80" />
        </header>

        <div className="sidebar-lifted-card mx-1.5 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px]">
          <div className="mx-2 mb-1.5 mt-2 h-9 animate-pulse rounded-[11px] bg-[var(--surface-secondary)]" />
          <div className="mx-2 mb-1.5 h-8 animate-pulse rounded-[10px] bg-[var(--surface-secondary)]" />
          <div className="min-h-0 flex-1 px-1.5">
            <SidebarListSkeleton rows={7} />
          </div>
          <div className="px-2 pb-2 pt-1.5">
            <div className="h-9 animate-pulse rounded-[11px] bg-[var(--surface-secondary)]" />
          </div>
        </div>
      </aside>

      <section className="relative flex min-w-0 flex-1 flex-col">
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2.5 px-3 pb-1.5 pt-2.5 sm:px-5 sm:pt-3">
          <div className="ios-glass-pill flex h-10 items-center gap-2 rounded-full py-1 pl-1.5 pr-4 sm:pl-2">
            <span className="h-8 w-8 animate-pulse rounded-full bg-[var(--surface-secondary)] md:hidden" />
            <span className="h-8 w-8 animate-pulse rounded-full bg-[var(--surface-secondary)]" />
            <div className="space-y-1">
              <span className="block h-3 w-20 animate-pulse rounded bg-[var(--surface-secondary)]" />
              <span className="block h-2 w-14 animate-pulse rounded bg-[var(--surface-secondary)]/70" />
            </div>
          </div>
          <span className="ios-glass-pill h-10 w-10 animate-pulse rounded-full" />
        </header>

        <div className="min-h-0 flex-1 overflow-hidden px-4 pb-4 pt-[74px] sm:px-8 sm:pt-[78px]">
          <div className="mx-auto flex h-full max-w-3xl flex-col justify-end">
            <MessageThreadSkeleton />
          </div>
        </div>

        <div className="chat-footer-dock relative z-10 shrink-0 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-5 sm:pb-2.5">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <div className="ios-glass-composer flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl px-2">
              <span className="h-8 w-8 shrink-0 animate-pulse rounded-md bg-[var(--surface-secondary)]" />
              <span className="h-8 w-8 shrink-0 animate-pulse rounded-md bg-[var(--surface-secondary)]" />
              <span className="h-3.5 flex-1 animate-pulse rounded bg-[var(--surface-secondary)]" />
            </div>
            <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--accent-soft)]" />
          </div>
        </div>
      </section>
    </main>
  );
}
