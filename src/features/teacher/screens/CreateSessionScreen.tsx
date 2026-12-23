import React, { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFInlineField, FFSwitchField, inlineFieldClass, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { toLocalIsoDate } from '../../../core/utils/format';

const CreateSessionScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [subject, setSubject] = useState('');
  const [batch, setBatch] = useState('');
  const [scheduledDate, setScheduledDate] = useState(toLocalIsoDate());
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!user?.familyId) {
      setSubmitError('Teacher family context is missing. Please sign in again.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await AttendanceRepository.createSession(user.familyId, {
        subject,
        sessionName: batch,
        scheduledDate,
        startTime,
        endTime: endTime || undefined,
        isRecurring,
      });
      navigate('/teacher');
    } catch {
      setSubmitError('Session creation failed. Verify the schedule details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Create session"
        subtitle="Set up attendance for the next class"
        showBack
      />

      <main className="page-enter flex w-full flex-col gap-3">

        {submitError ? (
          <FFCard variant="warm" className="p-4">
            <p className="text-sm text-alert-text">{submitError}</p>
          </FFCard>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          <FFFormCard>
            <FFFieldGrid>
              <label className={labelClass}>
                Subject
                <input
                  required
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className={stackedFieldClass}
                  placeholder="Mathematics"
                />
              </label>
              <label className={labelClass}>
                Session name
                <input
                  required
                  value={batch}
                  onChange={(event) => setBatch(event.target.value)}
                  className={stackedFieldClass}
                  placeholder="Batch A"
                />
              </label>
              <label className={labelClass}>
                Date
                <input
                  required
                  type="date"
                  value={scheduledDate}
                  onChange={(event) => setScheduledDate(event.target.value)}
                  className={stackedFieldClass}
                />
              </label>
              <label className={labelClass}>
                Start time
                <input
                  required
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  className={stackedFieldClass}
                />
              </label>
            </FFFieldGrid>

            <FFInlineField label="End time" hint="(optional)">
              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className={`${inlineFieldClass} w-36`}
              />
            </FFInlineField>

            <FFSwitchField label="Repeat weekly" hint="(same session every week)" checked={isRecurring}
              onChange={setIsRecurring} ariaLabel="Toggle recurring session" />

            <ul className="list-disc space-y-0.5 pl-4 font-body text-xs text-label-2">
              <li>Schedule within 7 days in the past and 30 days in the future.</li>
              <li>An end time must be later than the start time.</li>
              <li>Attendance submission auto-fills any assigned child not marked manually.</li>
            </ul>
          </FFFormCard>

          <div className="grid grid-cols-2 gap-2">
            <FFButton
              type="button"
              variant="outline"
              icon={<Clock className="h-4 w-4" />}
              onClick={() => navigate('/teacher')}
            >
              Back
            </FFButton>
            <FFButton
              type="submit"
              icon={<CheckCircle2 className="h-4 w-4" />}
              isLoading={isSubmitting}
            >
              Create session
            </FFButton>
          </div>
        </form>
      </main>
    </div>
  );
};

export default CreateSessionScreen;
