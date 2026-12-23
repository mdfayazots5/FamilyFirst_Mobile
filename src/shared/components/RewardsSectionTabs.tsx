import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * The three sections of the Rewards tab (FF-173): Shop, Goals and Coin ledger. Each section keeps its own screen
 * and route; this switch sits at the top of all three.
 */
const sections = [
  { label: 'Shop', path: '/parent/rewards' },
  { label: 'Goals', path: '/parent/goals' },
  { label: 'Coin ledger', path: '/parent/ledger' },
] as const;

const RewardsSectionTabs: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <div role="group" aria-label="Rewards sections" className="grid grid-cols-3 gap-1 rounded-ff border border-tint-text/10 bg-surface p-1">
      {sections.map((section) => {
        const active = pathname === section.path;
        return (
          <button
            key={section.path}
            type="button"
            aria-pressed={active}
            onClick={() => { if (!active) navigate(section.path, { replace: true }); }}
            className={`min-h-11 rounded-ff-sm px-1 font-body text-[13px] font-semibold leading-tight transition-colors ${
              active ? 'bg-tint text-white' : 'text-label-2 hover:bg-tint-text/5'
            }`}
          >
            {section.label}
          </button>
        );
      })}
    </div>
  );
};

export default RewardsSectionTabs;
