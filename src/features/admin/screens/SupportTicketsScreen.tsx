import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, MessageSquare, Send, X, LifeBuoy, User } from 'lucide-react';
import FFButton from '../../../shared/components/FFButton';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFBadge from '../../../shared/components/FFBadge';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import {
  AdminRepository,
  AdminSupportTicket,
} from '../repositories/AdminRepository';

type FilterType = 'all' | 'open' | 'pending' | 'resolved';

const getStatusVariant = (status: string): 'success' | 'accent' | 'alert' | 'gray' => {
  switch (status) {
    case 'open':     return 'alert';
    case 'pending':  return 'accent';
    case 'resolved': return 'success';
    default:         return 'gray';
  }
};

const SupportTicketsScreen: React.FC = () => {
  const [filter, setFilter]             = useState<FilterType>('all');
  const [searchQuery, setSearchQuery]   = useState('');
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<AdminSupportTicket | null>(null);
  const [replyText, setReplyText]       = useState('');

  const fetchTickets = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setTickets(await AdminRepository.getSupportTickets());
    } catch {
      setError('Could not load support tickets. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void fetchTickets(); }, []);

  const filteredTickets = tickets.filter(t => {
    const matchesFilter = filter === 'all' || t.status === filter;
    const matchesSearch =
      t.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.subject.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const handleReply = () => {
    if (!replyText.trim()) return;
    setReplyText('');
    setSelectedTicket(null);
  };

  const statuses: FilterType[] = ['all', 'open', 'pending', 'resolved'];

  return (
    <div>
      <FFPageHeader title="Support Tickets" subtitle="Help desk and user requests" showBack />

      <main className="space-y-4 page-enter">

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-label-3 w-4 h-4" />
          <input
            type="text"
            placeholder="Search tickets..."
            className="w-full h-12 pl-11 pr-4 bg-surface border border-separator rounded-xl font-body text-sm text-label focus:outline-none focus:ring-1 focus:ring-tint-text/20 placeholder:text-label-3"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {statuses.map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`flex-shrink-0 h-8 px-4 rounded-full font-body font-semibold text-xs transition-all capitalize ${
                filter === s
                  ? 'bg-tint text-white'
                  : 'bg-surface text-label-3 border border-separator'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Ticket list */}
        {isLoading ? (
          <FFEmptyState
            icon={<LifeBuoy className="w-8 h-8 text-label-3" />}
            title="Loading Tickets"
            message="Please wait while support tickets are loaded."
          />
        ) : error ? (
          <FFErrorState message={error} onRetry={() => void fetchTickets()} />
        ) : filteredTickets.length === 0 ? (
          <FFEmptyState
            icon={<LifeBuoy className="w-8 h-8 text-label-3" />}
            title="No Tickets Found"
            message={searchQuery ? 'Try a different search.' : 'No tickets match the selected filter.'}
          />
        ) : (
          <div className="space-y-3">
            <FFSectionHeader
              icon={<MessageSquare className="w-[18px] h-[18px]" />}
              title="Tickets"
              rightAction={
                <span className="font-body text-xs text-tint-text font-semibold">
                  {filteredTickets.length} found
                </span>
              }
            />

            <FFListCard>
              {filteredTickets.map(ticket => (
                <FFListRow
                  key={ticket.id}
                  leading={<FFAvatar name={ticket.user} size="sm" />}
                  title={ticket.subject}
                  subtitle={`${ticket.user} · ${ticket.createdAt} · ${ticket.id}`}
                  badge={<FFBadge variant={getStatusVariant(ticket.status)} size="sm">{ticket.status}</FFBadge>}
                  onClick={() => setSelectedTicket(ticket)}
                />
              ))}
            </FFListCard>
          </div>
        )}
      </main>

      {/* Ticket Detail Modal */}
      <AnimatePresence>
        {selectedTicket && (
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
              className="bg-surface w-full max-w-lg rounded-t-3xl sm:rounded-ff-lg shadow-elevated overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal header */}
              <div className="p-4 border-b border-separator flex items-center gap-3">
                <FFAvatar name={selectedTicket.user} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="font-display font-semibold text-sm text-label break-words">
                    {selectedTicket.subject}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-body text-xs text-label-3">{selectedTicket.id}</span>
                    <FFBadge variant={getStatusVariant(selectedTicket.status)} size="sm">
                      {selectedTicket.status}
                    </FFBadge>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="w-10 h-10 flex items-center justify-center text-label-3 hover:text-label transition-colors flex-shrink-0"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Chat area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas">
                {/* User message */}
                <div className="flex gap-3 max-w-[90%]">
                  <FFAvatar name={selectedTicket.user} size="sm" />
                  <div>
                    <div className="bg-surface rounded-ff p-3 shadow-card">
                      <p className="font-body text-sm text-label leading-relaxed">
                        {selectedTicket.lastMessage}
                      </p>
                    </div>
                    <p className="font-body text-xs text-label-3 mt-1">
                      {selectedTicket.user} · {selectedTicket.createdAt}
                    </p>
                  </div>
                </div>

                {/* Support reply */}
                <div className="flex gap-3 max-w-[90%] ml-auto flex-row-reverse">
                  <div className="w-8 h-8 bg-tint rounded-ff-sm flex items-center justify-center text-white flex-shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="bg-tint rounded-ff p-3 shadow-card">
                      <p className="font-body text-sm text-white leading-relaxed">
                        We're looking into this for you. We'll update you shortly.
                      </p>
                    </div>
                    <p className="font-body text-xs text-label-3 mt-1 text-right">
                      Support Team · 1h ago
                    </p>
                  </div>
                </div>
              </div>

              {/* Reply input */}
              <div className="p-4 border-t border-separator bg-surface">
                <div className="flex gap-3 items-end">
                  <textarea
                    placeholder="Type your reply..."
                    className="flex-1 p-3 bg-canvas border border-separator rounded-xl font-body text-sm text-label focus:outline-none focus:ring-1 focus:ring-tint-text/20 resize-none h-20 placeholder:text-label-3"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  <FFButton
                    icon={<Send className="w-4 h-4" />}
                    onClick={handleReply}
                    className="flex-shrink-0"
                  >
                    Send
                  </FFButton>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SupportTicketsScreen;
