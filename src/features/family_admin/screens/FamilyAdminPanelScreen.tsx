import React from 'react';
import { Users, Eye, Bell, ChevronRight, Shield, Settings, ClipboardList } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';

const familyModules = [
  {
    id: 'visibility',
    label: 'Module Access',
    desc: 'Control what each role can see',
    Icon: Eye,
    path: '/family-admin/modules',
    bg: 'bg-tint-text/10',
    iconColor: 'text-label',
  },
  {
    id: 'notifications',
    label: 'Notification Rules',
    desc: 'Set up family alert preferences',
    Icon: Bell,
    path: '/family-admin/notifications',
    bg: 'bg-tint-text/10',
    iconColor: 'text-tint-text',
  },
  {
    id: 'members',
    label: 'Family Members',
    desc: 'Manage profiles and invites',
    Icon: Users,
    path: '/parent/members',
    bg: 'bg-success/10',
    iconColor: 'text-success-text',
  },
];

const advancedModules = [
  {
    id: 'emergency',
    label: 'Emergency Access',
    desc: 'Emergency folder & SOS contacts',
    Icon: Shield,
    path: '/family-admin/emergency-access',
  },
  {
    id: 'finance',
    label: 'Finance Privacy',
    desc: 'Default sharing tiers for members',
    Icon: Settings,
    path: '/family-admin/finance-privacy',
  },
  {
    id: 'thresholds',
    label: 'Alert Thresholds',
    desc: 'Safety & document alert limits',
    Icon: ClipboardList,
    path: '/family-admin/alert-thresholds',
  },
  {
    id: 'storage',
    label: 'Storage',
    desc: 'Document storage provider',
    Icon: Settings,
    path: '/family-admin/storage',
  },
  // Level 2 config (FF-049 … FF-052)
  { id: 'doc-categories', label: 'Document Categories', desc: 'Names, order, expiry reminders', Icon: ClipboardList, path: '/family-admin/document-categories' },
  { id: 'safe-zone-rules', label: 'Safe Zone Rules', desc: 'Default radius and tracking', Icon: Shield, path: '/family-admin/safe-zone-rules' },
  { id: 'report-automation', label: 'Report Automation', desc: 'Weekly digest and monthly report', Icon: Settings, path: '/family-admin/report-automation' },
  { id: 'escalation', label: 'Escalation', desc: 'Who is alerted if nobody responds', Icon: Bell, path: '/family-admin/escalation' },
];

const FamilyAdminPanelScreen: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div>
      <FFPageHeader title="Family Admin" />

      {/* FF-126: grouped rows in one card per section, instead of one card per setting. */}
      <div className="space-y-4 page-enter">

        {/* Quick Actions */}
        <div className="space-y-2">
          <FFSectionHeader icon={<Settings />} title="Configuration" />
          <FFCard className="divide-y divide-separator">
            {familyModules.map(({ id, label, desc, Icon, path, bg, iconColor }) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(path)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-tint-text/5"
              >
                <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ff-sm ${bg}`}>
                  <Icon className={`h-[18px] w-[18px] ${iconColor}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-semibold text-label">{label}</span>
                  <span className="block font-body text-xs text-label-2">{desc}</span>
                </span>
                <ChevronRight className="h-4 w-4 flex-shrink-0 text-label-3" />
              </button>
            ))}
          </FFCard>
        </div>

        {/* Advanced Settings */}
        <div className="space-y-2">
          <FFSectionHeader icon={<Shield />} title="Advanced settings" />
          {/* Status badges ("Active", "App Managed") were fixed labels, not read from the settings: removed. */}
          <FFCard className="divide-y divide-separator">
            {advancedModules.map(({ id, label, desc, Icon, path }) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(path)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-tint-text/5"
              >
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ff-sm bg-fill text-label-2">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-semibold text-label">{label}</span>
                  <span className="block font-body text-xs text-label-2">{desc}</span>
                </span>
                <ChevronRight className="h-4 w-4 flex-shrink-0 text-label-3" />
              </button>
            ))}
          </FFCard>
        </div>

      </div>
    </div>
  );
};

export default FamilyAdminPanelScreen;
