import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HelpCircle, Lightbulb, BookOpen, X } from 'lucide-react';
import FFButton from '../../../shared/components/FFButton';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFBadge from '../../../shared/components/FFBadge';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import { AdminContentItem, AdminRepository } from '../repositories/AdminRepository';

type ContentType = 'onboarding' | 'tip' | 'faq';

const TAB_CONFIG: { id: ContentType; label: string }[] = [
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'tip',        label: 'Tips' },
  { id: 'faq',        label: 'FAQs' },
];

const getTabIcon = (type: ContentType, size = 'w-[18px] h-[18px]') => {
  switch (type) {
    case 'onboarding': return <BookOpen className={size} />;
    case 'tip':        return <Lightbulb className={size} />;
    case 'faq':        return <HelpCircle className={size} />;
  }
};

const ContentManagerScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ContentType>('onboarding');
  const [selectedItem, setSelectedItem] = useState<AdminContentItem | null>(null);
  const [items, setItems] = useState<AdminContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setItems(await AdminRepository.getContentItems());
    } catch {
      setError('Could not load content. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void fetchItems(); }, []);

  const filteredItems = items.filter(item => item.type === activeTab);
  const activeLabel = TAB_CONFIG.find(t => t.id === activeTab)?.label ?? '';

  return (
    <div>
      <FFPageHeader
        title="Content Manager"
        subtitle="Onboarding, tips, and FAQs"
        showBack
      />

      <main className="space-y-4 page-enter">

        {/* Summary hero */}
        <div className="rounded-ff bg-tint p-4">
          <p className="font-body text-white/70 text-xs">Content overview</p>
          <p className="font-display font-bold text-lg text-white mt-0.5">All content synced</p>
          <div className="flex items-center gap-3 mt-3">
            <div>
              <p className="font-numbers font-medium text-xl text-white">{items.length}</p>
              <p className="font-body text-xs text-white/60">Total items</p>
            </div>
            <div>
              <p className="font-numbers font-medium text-xl text-white">
                {items.filter(i => i.status === 'active').length}
              </p>
              <p className="font-body text-xs text-white/60">Published</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          {TAB_CONFIG.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 h-10 rounded-xl flex items-center justify-center gap-1.5 font-body font-semibold text-xs transition-all ${
                activeTab === tab.id
                  ? 'bg-tint text-white'
                  : 'bg-surface text-label-3 border border-separator'
              }`}
            >
              {getTabIcon(tab.id, 'w-3.5 h-3.5')}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Section */}
        <div className="space-y-3">
          <FFSectionHeader
            icon={getTabIcon(activeTab)}
            title={activeLabel}
            rightAction={
              <span className="font-body text-xs text-tint-text font-semibold">{filteredItems.length} items</span>
            }
          />

          {isLoading ? (
            <FFEmptyState
              icon={getTabIcon(activeTab, 'w-8 h-8')}
              title="Loading Content"
              message="Please wait while content is loaded."
            />
          ) : error ? (
            <FFErrorState message={error} onRetry={() => void fetchItems()} />
          ) : filteredItems.length === 0 ? (
            <FFEmptyState
              icon={getTabIcon(activeTab, 'w-8 h-8')}
              title="No Content Yet"
              message={`Add your first ${activeLabel.toLowerCase()} item.`}
            />
          ) : (
            <FFListCard>
              {filteredItems.map(item => (
                <FFListRow
                  key={item.id}
                  leading={<span className="flex size-9 items-center justify-center rounded-xl bg-tint-text/10 text-tint-text">{getTabIcon(item.type)}</span>}
                  title={item.title}
                  subtitle={item.content}
                  badge={<FFBadge variant={item.status === 'active' ? 'success' : 'gray'}>{item.status === 'active' ? 'Live' : 'Draft'}</FFBadge>}
                />
              ))}
            </FFListCard>
          )}
        </div>
      </main>

      {/* Edit Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-tint-text/20 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="bg-surface w-full max-w-lg rounded-t-3xl sm:rounded-ff-lg shadow-elevated overflow-hidden"
            >
              {/* Modal header */}
              <div className="p-4 border-b border-separator flex items-center gap-3">
                <div className="w-10 h-10 rounded-ff-sm bg-tint-text/10 flex items-center justify-center text-tint-text flex-shrink-0">
                  {getTabIcon(activeTab)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-semibold text-sm text-label">
                    Edit {activeLabel}
                  </p>
                  <p className="font-body text-xs text-label-3">ID: {selectedItem.id}</p>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="w-10 h-10 flex items-center justify-center text-label-3 hover:text-label transition-colors flex-shrink-0"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal body */}
              <div className="p-3 space-y-2">
                <div className="space-y-1.5">
                  <label className="font-body text-[13px] font-semibold text-label">
                    Title
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 bg-surface border border-tint-text/20 rounded-xl font-body text-sm text-label focus:outline-none focus:border-tint-text"
                    defaultValue={selectedItem.title}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-body text-[13px] font-semibold text-label">
                    Content
                  </label>
                  <textarea
                    className="w-full px-3 bg-surface border border-tint-text/20 rounded-xl font-body text-sm text-label min-h-[88px] resize-none focus:outline-none focus:border-tint-text"
                    defaultValue={selectedItem.content}
                  />
                </div>
              </div>

              {/* Modal footer */}
              <div className="p-4 pt-0 flex gap-3">
                <FFButton variant="outline" className="flex-1" onClick={() => setSelectedItem(null)}>
                  Cancel
                </FFButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ContentManagerScreen;
