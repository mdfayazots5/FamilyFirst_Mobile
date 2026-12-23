import React from 'react';
import { FileText, Star } from 'lucide-react';
import type { VaultDocument } from '../repositories/VaultRepository';
import FFListRow from '../../../shared/components/FFListRow';
import ExpiryBadge from './ExpiryBadge';

interface DocumentCardProps {
  document: VaultDocument;
  onClick: () => void;
}

/** One document as a list row (FF-171). Put rows inside <FFListCard>; tapping opens the document's Details page. */
const DocumentCard: React.FC<DocumentCardProps> = ({ document, onClick }) => {
  const uploadDate = new Date(document.uploadDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <FFListRow
      leading={<span className="flex size-9 items-center justify-center rounded-xl bg-fill"><FileText className="h-4 w-4 text-label" /></span>}
      title={
        <>
          {document.documentName}
          {document.isEmergencyPriority ? <Star className="ml-1 inline h-3.5 w-3.5 text-tint-text" fill="currentColor" aria-label="Emergency priority" /> : null}
        </>
      }
      subtitle={[document.memberName, uploadDate, document.versionNumber > 1 ? `v${document.versionNumber}` : ''].filter(Boolean).join(' · ')}
      badge={<ExpiryBadge status={document.expiryStatus} expiryDate={document.expiryDate} compact />}
      onClick={onClick}
    />
  );
};

export default DocumentCard;
