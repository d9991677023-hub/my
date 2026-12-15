type BadgeTone = 'emerald' | 'amber' | 'slate' | 'rose';

interface StatusRowProps {
  label: string;
  value: string;
  badge: string;
  tone: BadgeTone;
  detail?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald:
    'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300',
  amber:
    'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300',
  slate:
    'bg-slate-500/15 text-slate-700 ring-1 ring-slate-500/25 dark:text-slate-300',
  rose: 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 dark:text-rose-300',
};

export function StatusRow({ label, value, badge, tone, detail }: StatusRowProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
            {label}
          </p>
          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TONE_CLASSES[tone]}`}
        >
          {badge}
        </span>
      </div>
      {detail ? (
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {detail}
        </p>
      ) : null}
    </div>
  );
}
