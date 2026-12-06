import { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, X } from 'lucide-react';
import { RecoveryEvent } from '../lib/types';

interface RecoveryBannerProps {
  events: RecoveryEvent[];
  onDismiss: () => void;
}

export function RecoveryBanner({ events, onDismiss }: RecoveryBannerProps) {
  const [expanded, setExpanded] = useState(false);

  if (events.length === 0) return null;

  const latest = events[0];

  return (
    <section
      aria-label="Automatic self-healing status"
      className="bg-[#141821] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-300"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-medium text-white whitespace-nowrap shrink-0">
            Auto-Recovered
          </span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline shrink-0">
            ·
          </span>
          <span className="truncate text-slate-300 hidden sm:inline">
            {latest.message}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0 hidden md:inline">
            {latest.timestamp}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {events.length > 1 ? (
            <button
              type="button"
              onClick={() => setExpanded((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 rounded-md transition-colors whitespace-nowrap"
            >
              {expanded ? (
                <>
                  Hide log ({events.length})
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  View log ({events.length})
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss recovery log"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-400 mt-1 sm:hidden">{latest.message}</p>

      {expanded && events.length > 1 ? (
        <ul className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 text-xs text-slate-400">
          {events.map((ev) => (
            <li key={ev.id} className="flex items-center justify-between gap-3">
              <span className="truncate">
                <span className="font-medium text-slate-200 uppercase text-[11px]">
                  {ev.kind}
                </span>
                {' · '}
                {ev.message}
              </span>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                {ev.timestamp}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
