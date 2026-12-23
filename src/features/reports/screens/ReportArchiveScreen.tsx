import React, { useCallback, useEffect, useState } from 'react';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Calendar } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { ReportsRepository, DigestEntry } from '../repositories/ReportsRepository';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';

const ReportArchiveScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [entries, setEntries] = useState<DigestEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const familyId = user?.familyId;
  const load = useCallback(async () => {
    if (!familyId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await ReportsRepository.getDigestArchive(familyId);
      setEntries(data);
    } catch {
      setError('Could not load archive. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [familyId]);

  useEffect(() => { load(); }, [load]);
  // FF-126: reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(load);

  const handleOpen = (weekStartDate: string) => {
    navigate(`/reports/weekly?weekStartDate=${weekStartDate}`);
  };

  return (
    <div>
      <FFPageHeader
        title="Report Archive"
        subtitle="Last 12 months of weekly digests"
        showBack
      />

      <div className="space-y-2">
        {isLoading ? (
          [...Array(6)].map((_, i) => <FFShimmer key={i} className="h-16 rounded-ff" />)
        ) : error ? (
          <FFErrorState message={error} onRetry={load} />
        ) : entries.length === 0 ? (
          <FFEmptyState
            icon={<Calendar className="w-10 h-10 text-label-3" />}
            title="No archived digests yet"
            message="Weekly digests are stored every Sunday evening."
          />
        ) : (
          entries.map((entry, index) => (
            <button
              key={entry.weekStartDate}
              onClick={() => handleOpen(entry.weekStartDate)}
              className="w-full"
            >
              <FFCard className="flex items-center gap-3 p-4 text-left">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-numbers text-sm font-bold flex-shrink-0 ${
                  index === 0 ? 'bg-tint text-white' : 'bg-fill text-label-3'
                }`}>
                  {index === 0 ? 'New' : `W${entries.length - index}`}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-sm font-semibold text-label break-words">
                    Week of {new Date(entry.weekStartDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                  <p className="font-body text-xs text-label-3 mt-0.5">
                    Family Score: {entry.familyScore} · {entry.childCount} child{entry.childCount !== 1 ? 'ren' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`font-numbers text-xs font-bold px-2 py-0.5 rounded-full ${
                    entry.familyScore >= 80 ? 'text-success-text bg-success/10' :
                    entry.familyScore >= 60 ? 'text-tint-text bg-tint-text/10' :
                    'text-alert-text bg-alert/5'
                  }`}>
                    {entry.familyScore}
                  </span>
                  <ChevronRight className="w-4 h-4 text-label-3" />
                </div>
              </FFCard>
            </button>
          ))
        )}

        {entries.length > 0 && (
          <p className="font-body text-xs text-label-3 text-center pt-4">
            Digests older than 12 months are automatically removed.
          </p>
        )}
      </div>
    </div>
  );
};

export default ReportArchiveScreen;
