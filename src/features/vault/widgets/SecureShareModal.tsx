import React, { useState } from 'react';
import { X, Link2, Download, Clock, Copy, Check } from 'lucide-react';
import { VaultRepository, ShareLink } from '../repositories/VaultRepository';
import { useAuth } from '../../../core/auth/AuthContext';

interface SecureShareModalProps {
  documentId: string;
  documentName: string;
  onClose: () => void;
}

const SecureShareModal: React.FC<SecureShareModalProps> = ({ documentId, documentName, onClose }) => {
  const { user } = useAuth();
  const [expiryHours, setExpiryHours] = useState(72);
  const [allowDownload, setAllowDownload] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [shareLink, setShareLink] = useState<ShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!user?.familyId) return;
    setIsCreating(true);
    setError(null);
    try {
      const link = await VaultRepository.createShareLink(user.familyId, documentId, {
        expiryHours, allowDownload,
      });
      setShareLink(link);
    } catch {
      setError('Failed to create share link. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = () => {
    if (!shareLink) return;
    const fullUrl = `${window.location.origin}${shareLink.shareUrl}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 px-4 pb-4">
      <div className="bg-surface rounded-2xl w-full max-w-md shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-separator">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-label" />
            <h2 className="text-base font-bold text-label">Share Document</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-fill transition-colors">
            <X className="w-4 h-4 text-label-2" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-sm text-label-2 truncate">
            <span className="font-medium text-label">{documentName}</span>
          </p>

          {!shareLink ? (
            <>
              {/* Expiry picker */}
              <div>
                <label className="text-xs font-medium text-label-2 uppercase tracking-wide mb-2 block">
                  Link expires after
                </label>
                <div className="flex gap-2">
                  {[24, 72, 168].map(h => (
                    <button
                      key={h}
                      onClick={() => setExpiryHours(h)}
                      className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors
                        ${expiryHours === h
                          ? 'bg-tint text-white'
                          : 'bg-fill text-label-2 hover:bg-fill-strong'}`}
                    >
                      {h === 24 ? '1 day' : h === 72 ? '3 days' : '7 days'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Download toggle */}
              <div className="flex items-center justify-between p-3 bg-fill rounded-xl">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-label-2" />
                  <span className="text-sm text-label-2">Allow download</span>
                </div>
                <button
                  onClick={() => setAllowDownload(v => !v)}
                  className={`w-10 h-6 rounded-full transition-colors ${
                    allowDownload ? 'bg-tint' : 'bg-fill-strong'
                  }`}
                >
                  <span className={`block w-4 h-4 bg-surface rounded-full shadow transition-transform mx-1
                    ${allowDownload ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="w-full py-3 bg-tint text-white rounded-xl font-semibold
                           hover:bg-opacity-90 disabled:opacity-50 transition-all"
              >
                {isCreating ? 'Creating link…' : 'Create Secure Link'}
              </button>

              <p className="text-xs text-label-2 text-center">
                No FamilyFirst account required to view · Read-only
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 p-3 bg-fill rounded-xl">
                <Clock className="w-4 h-4 text-gold-text flex-shrink-0" />
                <p className="text-xs text-label-2 flex-1">
                  Expires {new Date(shareLink.expiresAt).toLocaleString('en-IN', {
                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="flex gap-2">
                <div className="flex-1 px-3 py-2 bg-fill rounded-xl text-xs text-label-2 truncate">
                  {`${window.location.origin}${shareLink.shareUrl}`}
                </div>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-3 py-2 bg-tint text-white rounded-xl text-sm font-medium"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <button
                onClick={onClose}
                className="w-full py-3 bg-fill text-label-2 rounded-xl font-semibold hover:bg-fill-strong transition-all"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecureShareModal;
