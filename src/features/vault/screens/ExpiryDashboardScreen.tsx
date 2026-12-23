import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { VaultRepository } from '../repositories/VaultRepository';
import type { VaultDocument } from '../repositories/VaultRepository';
import DocumentCard from '../widgets/DocumentCard';
import { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFCard from '../../../shared/components/FFCard';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';

const ExpiryDashboardScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const familyId = user?.familyId;
  const resource = useApiResource<VaultDocument[]>(
    familyId
      ? () => VaultRepository.getExpiringDocuments(familyId).then(docs => {
          const priority = { Red: 0, Amber: 1, Green: 2, None: 3 };
          return [...docs].sort((a, b) => (priority[a.expiryStatus] ?? 3) - (priority[b.expiryStatus] ?? 3));
        })
      : null,
    [familyId],
    'Expiring documents could not be loaded.',
  );
  const documents = resource.data ?? [];
  const isLoading = resource.isLoading;
  const loadError = familyId ? resource.error : 'Family details are not available.';

  const redCount   = documents.filter(d => d.expiryStatus === 'Red').length;
  const amberCount = documents.filter(d => d.expiryStatus === 'Amber').length;

  return (
    <div>
      <FFPageHeader
        title="Expiry Dashboard"
        subtitle="Documents expiring within 90 days"
        showBack
      />

      <main className="space-y-4 page-enter">
        {/* Summary tiles */}
        {!isLoading && documents.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <FFCard className="p-4">
              <AlertTriangle className="w-5 h-5 text-alert-text mb-2" />
              <p className="font-numbers font-medium text-xl text-alert-text tabular-nums">{redCount}</p>
              <p className="font-body text-xs text-label-3 mt-0.5">Expiring &lt;30 days</p>
            </FFCard>
            <FFCard className="p-4">
              <Clock className="w-5 h-5 text-tint-text mb-2" />
              <p className="font-numbers font-medium text-xl text-tint-text tabular-nums">{amberCount}</p>
              <p className="font-body text-xs text-label-3 mt-0.5">Expiring 30–90 days</p>
            </FFCard>
          </div>
        )}

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <FFShimmer key={i} className="h-16 rounded-ff" />)}
          </div>
        ) : loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : documents.length === 0 ? (
          <FFEmptyState
            title="All documents are current"
            message="No documents expiring within the next 90 days."
          />
        ) : (
          <FFListCard>
            {documents.map(doc => (
              <DocumentCard
                key={doc.documentId}
                document={doc}
                onClick={() => navigate(`/vault/${doc.documentId}`)}
              />
            ))}
          </FFListCard>
        )}
      </main>
    </div>
  );
};

export default ExpiryDashboardScreen;
