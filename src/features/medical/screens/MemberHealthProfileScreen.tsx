import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Heart, Edit3 } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { MedicalRepository, HealthProfile } from '../repositories/MedicalRepository';
import AllergyBadge from '../widgets/AllergyBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { UserRole } from '../../../core/auth/AuthContext';

const STATUS_CONFIG = {
  Given:         { color: 'text-success-text',  bg: 'bg-success/10',  dot: 'bg-success' },
  Due:           { color: 'text-tint-text',   bg: 'bg-tint-text/10',   dot: 'bg-accent' },
  Overdue:       { color: 'text-alert-text',    bg: 'bg-alert/10',    dot: 'bg-alert' },
  NotApplicable: { color: 'text-label-3', bg: 'bg-fill',     dot: 'bg-fill-strong' },
};

const MemberHealthProfileScreen: React.FC = () => {
  const navigate = useNavigate();
  const { memberId } = useParams<{ memberId: string }>();
  const { user } = useAuth();

  const familyId = user?.familyId;
  const resource = useApiResource<HealthProfile>(
    familyId && memberId ? () => MedicalRepository.getHealthProfile(familyId, memberId) : null,
    [familyId, memberId],
    'This health profile could not be loaded.',
  );
  const profile = resource.data;
  const isLoading = resource.isLoading;
  const loadError = familyId && memberId ? resource.error : 'Member details are not available.';
  const [activeTab, setActiveTab] = useState<'overview' | 'medications' | 'vaccinations'>('overview');

  const canEdit = user?.role === UserRole.PARENT || user?.role === UserRole.FAMILY_ADMIN;

  if (loadError) {
    return (
      <div>
        <FFPageHeader title="Health Profile" showBack />
        <div>
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId && memberId ? resource.reload : undefined} />
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div>
        <FFPageHeader title="Health Profile" showBack />
        <div className="space-y-3">
          <FFShimmer className="h-24 rounded-ff" />
          <FFShimmer className="h-36 rounded-ff" />
          <FFShimmer className="h-24 rounded-ff" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center p-4 gap-3">
        <p className="font-body text-sm text-label-2">Profile not found.</p>
        <FFButton onClick={() => navigate(-1)}>Go Back</FFButton>
      </div>
    );
  }

  const activeMeds = profile.currentMedications.filter(m => !m.isArchived);
  const dueVaccinations = profile.vaccinationStatus.filter(v => v.status === 'Due' || v.status === 'Overdue');

  return (
    <div>
      <FFPageHeader
        title={profile.memberName}
        subtitle="Health Profile"
        showBack
        rightAction={
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                onClick={() => navigate(`/medical/${memberId}/edit`)}
                className="p-2 rounded-xl bg-white/10"
                aria-label="Edit profile"
              >
                <Edit3 className="w-4 h-4 text-white" />
              </button>
            )}
            <button
              onClick={() => navigate(`/medical/${memberId}/emergency-card`)}
              className="flex items-center gap-1.5 bg-alert text-white px-3 py-1.5 rounded-xl text-xs font-semibold"
            >
              <Heart className="w-3.5 h-3.5" fill="currentColor" />
              Emergency
            </button>
          </div>
        }
      />

      {/* Blood group strip — below header, still primary bg */}
      <div className="rounded-ff bg-tint p-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-ff bg-alert/20 border border-alert/30 flex flex-col items-center justify-center">
            <Heart className="w-5 h-5 text-alert-text mb-0.5" fill="currentColor" />
            <span className="font-numbers font-bold text-lg text-white">
              {profile.bloodGroup || '?'}
            </span>
          </div>
          <div className="flex-1">
            {!profile.isProfileComplete ? (
              <div className="bg-accent/20 border border-accent/30 rounded-xl px-3 py-2">
                <p className="font-body text-xs font-medium text-tint-text">
                  Profile incomplete — add Blood Group and Allergies to enable emergency card sharing.
                </p>
              </div>
            ) : (
              <p className="font-body text-xs text-success-text">Profile complete · Emergency card ready</p>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-separator bg-surface px-4">
        {(['overview', 'medications', 'vaccinations'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 font-body text-sm font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'text-label border-b-2 border-tint-text'
                : 'text-label-3'
            }`}
          >
            {tab}
            {tab === 'medications' && activeMeds.length > 0 && (
              <span className="ml-1 text-xs bg-tint-text/10 text-label px-1.5 py-0.5 rounded-full">
                {activeMeds.length}
              </span>
            )}
            {tab === 'vaccinations' && dueVaccinations.length > 0 && (
              <span className="ml-1 text-xs bg-tint-text/10 text-tint-text px-1.5 py-0.5 rounded-full">
                {dueVaccinations.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-4">

        {/* Overview tab */}
        {activeTab === 'overview' && (
          <>
            <AllergyBadge allergies={profile.knownAllergies} />

            {profile.chronicConditions.length > 0 && (
              <FFCard className="p-4">
                <p className="font-body text-xs font-medium text-label-3 uppercase tracking-wider mb-2">Chronic Conditions</p>
                <div className="flex flex-wrap gap-2">
                  {profile.chronicConditions.map(c => (
                    <span key={c} className="font-body text-sm bg-tint-text/10 text-label px-3 py-1 rounded-full">{c}</span>
                  ))}
                </div>
              </FFCard>
            )}

            {profile.primaryDoctor && (
              <FFCard className="p-4 space-y-2">
                <p className="font-body text-xs font-medium text-label-3 uppercase tracking-wider">Primary Doctor</p>
                <p className="font-body text-sm font-semibold text-label">{profile.primaryDoctor.name}</p>
                {profile.primaryDoctor.phone && (
                  <a href={`tel:${profile.primaryDoctor.phone}`} className="font-body text-sm text-success-text">
                    {profile.primaryDoctor.phone}
                  </a>
                )}
              </FFCard>
            )}

            {profile.emergencyContact && (
              <FFCard className="p-4 space-y-2">
                <p className="font-body text-xs font-medium text-label-3 uppercase tracking-wider">Emergency Contact</p>
                <p className="font-body text-sm font-semibold text-label">
                  {profile.emergencyContact.name}
                  {profile.emergencyContact.relationship && (
                    <span className="text-label-3 font-normal"> · {profile.emergencyContact.relationship}</span>
                  )}
                </p>
                {profile.emergencyContact.phone && (
                  <a href={`tel:${profile.emergencyContact.phone}`} className="font-body text-sm text-success-text">
                    {profile.emergencyContact.phone}
                  </a>
                )}
              </FFCard>
            )}

            {/* Health Timeline entry hidden: no timeline screen/route exists yet (it fell through to "/").
                The API (GET .../timeline) is ready — re-add this button when the screen is built. */}
          </>
        )}

        {/* Medications tab */}
        {activeTab === 'medications' && (
          <>
            {/* "Add Prescription" hidden: no add-prescription screen/route exists yet (it fell through to "/").
                The API (POST .../prescriptions) is ready — re-add this button when the screen is built. */}
            {activeMeds.length === 0 ? (
              <p className="font-body text-sm text-label-3 text-center py-6">No active medications.</p>
            ) : (
              activeMeds.map(med => (
                <FFCard key={med.prescriptionId} className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-body text-sm font-semibold text-label">{med.medicationName}</p>
                      <p className="font-body text-xs text-label-2 mt-0.5">{med.dosage} · {med.frequency}</p>
                      <p className="font-body text-xs text-label-3 mt-0.5">Dr. {med.prescribingDoctor}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {med.isRecurring && (
                        <span className="font-body text-xs bg-tint-text/10 text-label px-2 py-0.5 rounded-full">Daily</span>
                      )}
                      {med.endDate && (
                        <span className="font-body text-xs text-label-3">Until {med.endDate}</span>
                      )}
                    </div>
                  </div>
                </FFCard>
              ))
            )}
          </>
        )}

        {/* Vaccinations tab */}
        {activeTab === 'vaccinations' && (
          <>
            {canEdit && (
              <FFListCard>
                <FFListRow
                  title="Vaccination tracker"
                  subtitle="Add or update vaccination records"
                  onClick={() => navigate(`/medical/${memberId}/vaccinations`)}
                />
              </FFListCard>
            )}
            {profile.vaccinationStatus.length === 0 ? (
              <p className="font-body text-sm text-label-3 text-center py-6">No vaccination records.</p>
            ) : (
              profile.vaccinationStatus.map(v => {
                const cfg = STATUS_CONFIG[v.status] ?? STATUS_CONFIG.NotApplicable;
                return (
                  <div key={v.vaccinationId} className="flex items-center gap-3 bg-surface border border-separator rounded-ff p-4 shadow-card">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />
                    <div className="flex-1">
                      <p className="font-body text-sm font-medium text-label">{v.vaccineName}</p>
                      <p className="font-body text-xs text-label-3 mt-0.5">
                        {v.status === 'Given' && v.givenDate
                          ? `Given: ${new Date(v.givenDate).toLocaleDateString('en-IN')}`
                          : v.dueDate
                          ? `Due: ${new Date(v.dueDate).toLocaleDateString('en-IN')}`
                          : v.status}
                      </p>
                    </div>
                    <span className={`font-body text-xs font-medium px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                      {v.status}
                    </span>
                  </div>
                );
              })
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default MemberHealthProfileScreen;
