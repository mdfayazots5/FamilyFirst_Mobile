import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  TrendingUp,
  UserPlus,
  ShoppingBag,
  ListTodo,
  ChevronRight,
  Bell,
  Settings,
  Server,
  Activity,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AdminRepository, AdminDashboardStats } from '../repositories/AdminRepository';
import FFCard from '../../../shared/components/FFCard';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';

const adminModules = [
  { id: 'families',  label: 'Families',      desc: 'Manage all families',        Icon: Users,     path: '/admin/families' },
  { id: 'tasks',     label: 'Templates',     desc: 'Task and routine templates',  Icon: ListTodo,  path: '/admin/task-templates' },
  { id: 'rewards',   label: 'Rewards',       desc: 'Global reward catalog',       Icon: ShoppingBag, path: '/admin/reward-catalog' },
  { id: 'campaigns', label: 'Broadcasts',    desc: 'Push campaigns',              Icon: Bell,      path: '/admin/campaigns' },
  { id: 'config',    label: 'Configuration', desc: 'Platform settings and flags', Icon: Settings,  path: '/admin/config' },
];

const AdminDashboardScreen: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats]       = useState<AdminDashboardStats | null>(null);
  const [activityLogs, setActivityLogs] = useState<Array<{ id: string; dotColor: string; message: string; time: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError]         = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, logs] = await Promise.all([
        AdminRepository.getDashboardStats(),
        AdminRepository.getActivityLogs(),
      ]);
      setStats(data);
      setActivityLogs(logs);
    } catch {
      setError('Could not load dashboard. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (isLoading) {
    return (
      <div className="space-y-4 page-enter">
        <div className="grid grid-cols-2 gap-3">
          <FFShimmer className="h-20 rounded-ff" />
          <FFShimmer className="h-20 rounded-ff" />
          <FFShimmer className="h-20 rounded-ff" />
          <FFShimmer className="h-20 rounded-ff" />
        </div>
        <FFShimmer className="h-10 rounded-ff w-32" />
        <div className="grid grid-cols-2 gap-3">
          <FFShimmer className="h-24 rounded-ff" />
          <FFShimmer className="h-24 rounded-ff" />
          <FFShimmer className="h-24 rounded-ff" />
          <FFShimmer className="h-24 rounded-ff" />
        </div>
        <FFShimmer className="h-48 rounded-ff" />
      </div>
    );
  }

  return (
    <div className="space-y-4 page-enter">

      {/* FF-126: the header already says "Dashboard"; numbers sit in one compact row. */}
      {error ? (
        <FFErrorState message={error} onRetry={fetchStats} />
      ) : (
        <FFStatRow>
          <FFStatTile icon={<Users />} value={stats?.totalFamilies ?? 0} label="Families" />
          <FFStatTile icon={<TrendingUp />} value={stats?.activeFamilies ?? 0} label="Active" />
          <FFStatTile icon={<UserPlus />} value={stats?.newSignupsToday ?? 0} label="New today" />
        </FFStatRow>
      )}

      {/* Platform modules: a compact list with full titles (the 2-column tiles truncated them). */}
      <div className="space-y-2">
        <FFSectionHeader icon={<Server />} title="Platform" />
        <FFCard className="divide-y divide-black/5">
          {adminModules.map(({ id, label, desc, Icon, path }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(path)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-primary/5"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ff-sm bg-accent/10 text-accent">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-semibold text-primary">{label}</span>
                <span className="block font-body text-xs text-slate-600">{desc}</span>
              </span>
              <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-400" />
            </button>
          ))}
        </FFCard>
      </div>

      {/* Activity Log */}
      <div className="space-y-3">
        <FFSectionHeader
          icon={<Activity />}
          title="Activity Log"
        />
        <FFCard className="p-4">
          {activityLogs.map((log, i) => (
            <div
              key={log.id}
              className={`flex items-start gap-3 py-3 ${
                i < activityLogs.length - 1 ? 'border-b border-black/5' : ''
              }`}
            >
              <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${log.dotColor}`} />
              <div className="flex-1 min-w-0">
                <p className="font-body text-sm text-primary break-words">{log.message}</p>
                <p className="font-body text-xs text-gray-400 mt-0.5">{log.time}</p>
              </div>
            </div>
          ))}
        </FFCard>
      </div>

    </div>
  );
};

export default AdminDashboardScreen;
