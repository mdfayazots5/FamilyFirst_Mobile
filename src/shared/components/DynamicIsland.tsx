import React, { useSyncExternalStore } from 'react';
import { AnimatePresence } from 'motion/react';
import { Bell, Check, ChevronRight, TriangleAlert, X } from 'lucide-react';
import { island } from '../../core/island/islandStore';
import FFIsland from './FFIsland';

const tones = {
  info: { icon: Bell, color: 'text-sky-300' },
  success: { icon: Check, color: 'text-green-400' },
  alert: { icon: TriangleAlert, color: 'text-red-400' },
};

/** Shows the current island message: a pill for a few words, a panel when there is also a second line. */
const DynamicIsland: React.FC = () => {
  const item = useSyncExternalStore(island.subscribe, island.current);
  const tone = tones[item?.tone ?? 'info'];
  const Icon = tone.icon;
  const expanded = !!item?.body;

  return (
    <div role="status" aria-live="polite">
      <AnimatePresence>
        {item ? (
          <FFIsland key={item.id} expanded={expanded}>
            {expanded ? (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { item.onTap?.(); island.dismiss(item.id); }} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 ${tone.color}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-body text-sm font-semibold">{item.title}</span>
                    <span className="block truncate font-body text-xs text-white/70">{item.body}</span>
                  </span>
                  {item.onTap ? <ChevronRight className="h-4 w-4 shrink-0 text-white/50" aria-hidden="true" /> : null}
                </button>
                <button type="button" onClick={() => island.dismiss(item.id)} aria-label="Dismiss notification" className="flex size-11 shrink-0 items-center justify-center rounded-full text-white/60">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <span className="flex min-h-9 items-center gap-8 px-3 font-body text-sm font-semibold">
                <Icon className={`h-4 w-4 shrink-0 ${tone.color}`} aria-hidden="true" />
                <span className={`truncate ${tone.color}`}>{item.title}</span>
              </span>
            )}
          </FFIsland>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

export default DynamicIsland;
