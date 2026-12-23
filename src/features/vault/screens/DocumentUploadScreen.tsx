import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Camera, File, CheckCircle, AlertCircle, User } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  DocumentCategoryOption,
  VaultRepository,
} from '../repositories/VaultRepository';
import { FamilyRepository, FamilyMember, familyMemberIdOf } from '../../family/repositories/FamilyRepository';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormSection, FFSwitchField, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { useApiResource } from '../../../core/hooks/useApiResource';

type Step = 'pick' | 'details' | 'uploading' | 'success' | 'error';

const DocumentUploadScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState<Step>('pick');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [documentName, setDocumentName] = useState('');
  const [category, setCategory] = useState(1);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [tags, setTags] = useState('');
  const [isEmergencyPriority, setIsEmergencyPriority] = useState(false);

  const familyId = user?.familyId;
  // Lookup data (API) via the shared resource hook; the selected member/category stay form state.
  const membersResource = useApiResource<FamilyMember[]>(
    familyId ? () => FamilyRepository.getMembers(familyId) : null,
    [familyId],
    'Family members could not be loaded.',
  );
  const categoriesResource = useApiResource<DocumentCategoryOption[]>(
    () => VaultRepository.getDocumentCategories(),
    [],
    'Document categories could not be loaded.',
  );
  const members = membersResource.data ?? [];
  const categories = categoriesResource.data ?? [];
  const categoriesError = categoriesResource.error ?? membersResource.error;

  useEffect(() => {
    if (membersResource.data && membersResource.data.length > 0) {
      setSelectedMemberId(current => current || membersResource.data![0].id);
    }
  }, [membersResource.data]);

  useEffect(() => {
    if (categoriesResource.data && categoriesResource.data.length > 0) {
      setCategory(categoriesResource.data[0].value);
    }
  }, [categoriesResource.data]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setDocumentName(file.name.replace(/\.[^/.]+$/, ''));
    if (file.type.startsWith('image/')) setPreviewUrl(URL.createObjectURL(file));
    setStep('details');
  };

  const handleUpload = async () => {
    if (!user?.familyId || !selectedFile || !selectedMemberId) return;
    setStep('uploading');
    try {
      const contentType = selectedFile.type || 'application/octet-stream';
      const { uploadUrl, fileUrl } = await VaultRepository.getUploadUrl(
        user.familyId, selectedFile.name, contentType, category,
      );
      await VaultRepository.uploadFile(uploadUrl, selectedFile, contentType);
      await VaultRepository.createDocument(user.familyId, {
        documentName: documentName.trim() || selectedFile.name,
        memberId: selectedMemberId, category, fileUrl,
        expiryDate: expiryDate || undefined,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
        isEmergencyPriority,
      });
      setStep('success');
    } catch {
      setErrorMsg('Upload failed. Please check your connection and try again.');
      setStep('error');
    }
  };

  const fLabel = labelClass;

  return (
    <div>
      <FFPageHeader title="Upload Document" showBack />

      <main className="space-y-4 page-enter">

        {/* Step: pick source */}
        {step === 'pick' && (
          <div className="space-y-3">
            <p className="font-body text-sm text-label-2 mb-4">Choose how to add your document</p>

            <label className="flex items-center gap-3 p-4 bg-surface border border-separator rounded-ff shadow-card cursor-pointer hover:shadow-card-hover transition-all">
              <div className="p-3 bg-tint-text/10 rounded-xl flex-shrink-0">
                <Camera className="w-5 h-5 text-label" />
              </div>
              <div>
                <p className="font-display font-semibold text-sm text-label">Take a Photo</p>
                <p className="font-body text-xs text-label-3">Capture with camera</p>
              </div>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
            </label>

            <label className="flex items-center gap-3 p-4 bg-surface border border-separator rounded-ff shadow-card cursor-pointer hover:shadow-card-hover transition-all">
              <div className="p-3 bg-tint-text/10 rounded-xl flex-shrink-0">
                <File className="w-5 h-5 text-tint-text" />
              </div>
              <div>
                <p className="font-display font-semibold text-sm text-label">Choose File</p>
                <p className="font-body text-xs text-label-3">PDF, JPG, PNG, HEIC</p>
              </div>
              <input type="file" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif" className="hidden" onChange={handleFileChange} />
            </label>
          </div>
        )}

        {/* Step: details */}
        {step === 'details' && (
          <div className="space-y-3">
            <FFFormCard>
              {previewUrl && (
                <img src={previewUrl} alt="Preview" className="h-24 w-full rounded-xl object-cover" />
              )}

              <label className={fLabel}>
                Document name *
                <input
                  value={documentName}
                  onChange={e => setDocumentName(e.target.value)}
                  className={stackedFieldClass}
                  placeholder="e.g. Arjun Passport"
                />
              </label>

              <FFFormSection title="For which member? *">
                {members.length === 0 ? (
                  <div className="flex min-h-11 items-center gap-2 rounded-xl border border-separator bg-surface px-3">
                    <User className="h-4 w-4 text-label-3" />
                    <span className="font-body text-sm text-label-2">Loading members…</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {members.map(m => (
                      <button
                        key={familyMemberIdOf(m)}
                        type="button"
                        aria-pressed={selectedMemberId === familyMemberIdOf(m)}
                        onClick={() => setSelectedMemberId(familyMemberIdOf(m))}
                        className={`flex min-h-11 items-center gap-2 rounded-xl border px-2.5 text-left transition-colors ${
                          selectedMemberId === familyMemberIdOf(m)
                            ? 'border-tint-text bg-tint text-white'
                            : 'border-separator bg-surface text-label'
                        }`}
                      >
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-body text-xs font-semibold leading-tight">{m.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </FFFormSection>

              <FFFieldGrid>
                <label className={fLabel}>
                  Category *
                  <select
                    value={category}
                    onChange={e => setCategory(Number(e.target.value))}
                    className={stackedFieldClass}
                  >
                    {categories.map((item) => (
                      <option key={item.id} value={item.value}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <label className={fLabel}>
                  Expiry date{[2, 5].includes(category) ? ' (recommended)' : ''}
                  <input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} className={stackedFieldClass} />
                </label>
              </FFFieldGrid>
              {categoriesError ? (
                <p className="text-xs text-alert-text">{categoriesError}</p>
              ) : null}

              <label className={fLabel}>
                Tags <span className="font-normal text-label-2">(comma separated)</span>
                <input
                  value={tags}
                  onChange={e => setTags(e.target.value)}
                  className={stackedFieldClass}
                  placeholder="passport, travel, 2025"
                />
              </label>

              <FFSwitchField label="Emergency priority" hint="(shown in the Emergency Folder, max 5 per family)" checked={isEmergencyPriority}
                onChange={setIsEmergencyPriority} ariaLabel="Toggle emergency priority" />
            </FFFormCard>

            <FFButton onClick={handleUpload} disabled={!documentName.trim() || !selectedMemberId} className="w-full">
              Upload Document
            </FFButton>
          </div>
        )}

        {/* Step: uploading */}
        {step === 'uploading' && (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div className="w-16 h-16 bg-tint-text/10 rounded-full flex items-center justify-center">
              <Upload className="w-8 h-8 text-label animate-pulse" />
            </div>
            <p className="font-display font-semibold text-sm text-label">Uploading securely…</p>
            <p className="font-body text-xs text-label-3">This may take a moment</p>
          </div>
        )}

        {/* Step: success */}
        {step === 'success' && (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-success-text" />
            </div>
            <p className="font-display font-semibold text-base text-label">Document Saved!</p>
            <p className="font-body text-sm text-label-2 text-center">Your document is securely stored in the vault.</p>
            <div className="flex gap-3 w-full">
              <FFButton
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setStep('pick');
                  setSelectedFile(null);
                  setPreviewUrl(null);
                  setDocumentName('');
                  setTags('');
                  setExpiryDate('');
                  setIsEmergencyPriority(false);
                }}
              >
                Upload Another
              </FFButton>
              <FFButton className="flex-1" onClick={() => navigate('/vault')}>Go to Vault</FFButton>
            </div>
          </div>
        )}

        {/* Step: error */}
        {step === 'error' && (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div className="w-16 h-16 bg-alert/10 rounded-full flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-alert-text" />
            </div>
            <p className="font-display font-semibold text-sm text-label">Upload Failed</p>
            <p className="font-body text-sm text-label-2 text-center">{errorMsg}</p>
            <FFButton className="w-full" onClick={() => setStep('details')}>Try Again</FFButton>
          </div>
        )}
      </main>
    </div>
  );
};

export default DocumentUploadScreen;
