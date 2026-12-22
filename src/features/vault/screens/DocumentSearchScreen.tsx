import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { useAuth } from '../../../core/auth/AuthContext';
import { VaultRepository } from '../repositories/VaultRepository';
import type { VaultDocument } from '../repositories/VaultRepository';
import DocumentCard from '../widgets/DocumentCard';
import { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFShimmer from '../../../shared/components/FFShimmer';

const EXPIRY_FILTERS = [
  { label: 'All', value: undefined },
  { label: 'Expiring soon', value: 'expiring-soon' },
];

const DocumentSearchScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [expiryFilter, setExpiryFilter] = useState<string | undefined>(undefined);
  const [results, setResults] = useState<VaultDocument[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const doSearch = useCallback(async (q: string, expiry?: string) => {
    if (!user?.familyId) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const result = await VaultRepository.listDocuments(user.familyId, {
        search: q || undefined,
        expiryStatus: expiry,
        pageSize: 50,
      });
      setResults(result.items);
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [user?.familyId]);

  const handleQueryChange = (q: string) => {
    setQuery(q);
    if (q.length >= 2 || q.length === 0) doSearch(q, expiryFilter);
  };

  const handleExpiryFilter = (v: string | undefined) => {
    setExpiryFilter(v);
    doSearch(query, v);
  };

  return (
    <div>
      {/* FF-126: the app header shows the title and back; the search field sits at the top of the page. */}
      <FFPageHeader title="Search documents" />
      <div className="sticky top-[var(--app-header-height)] z-30 -mx-4 bg-bg-cream px-4 pb-3 pt-1">
        <div className="flex items-center gap-3">
          <div className="flex min-h-12 flex-1 items-center gap-2 rounded-ff border border-black/10 bg-white px-3">
            <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={e => handleQueryChange(e.target.value)}
              placeholder="Search documents, members, tags…"
              className="flex-1 bg-transparent font-body text-base text-primary placeholder-slate-400 focus:outline-none"
            />
            {query.length > 0 && (
              <button onClick={() => handleQueryChange('')} aria-label="Clear search">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="space-y-4">
        {/* Filters */}
        <div className="flex gap-2">
          {EXPIRY_FILTERS.map(f => (
            <button
              key={String(f.value)}
              onClick={() => handleExpiryFilter(f.value)}
              className={`px-3 py-1.5 rounded-full font-body text-xs font-semibold transition-colors ${
                expiryFilter === f.value
                  ? 'bg-primary text-white'
                  : 'bg-white text-gray-500 border border-black/5'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Results */}
        {isSearching ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => <FFShimmer key={i} className="h-16 rounded-ff" />)}
          </div>
        ) : !hasSearched ? (
          <div className="text-center py-6">
            <p className="font-body text-sm text-gray-400">Start typing to search your documents</p>
          </div>
        ) : results.length === 0 ? (
          <FFEmptyState
            title="No documents found"
            message={`No results for "${query || 'current filters'}".`}
          />
        ) : (
          <div className="space-y-2">
            <p className="font-body text-xs text-gray-500 px-1">{results.length} result{results.length !== 1 ? 's' : ''}</p>
            <FFListCard>
            {results.map(doc => (
              <DocumentCard
                key={doc.documentId}
                document={doc}
                onClick={() => navigate(`/vault/${doc.documentId}`)}
              />
            ))}
            </FFListCard>
          </div>
        )}
      </main>
    </div>
  );
};

export default DocumentSearchScreen;
