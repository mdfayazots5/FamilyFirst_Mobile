import React, { useState } from 'react';
import FFButton from './FFButton';
import { FFFormCard, FFFormMessage } from './FFFormParts';

export interface FFFormStep {
  /** Short name shown next to "Step 1 of 2". */
  title: string;
  content: React.ReactNode;
  /** Return a message to stop at this step (Next is blocked), or null/undefined when the step is fine. */
  validate?: () => string | null | undefined;
}

interface FFStepFormProps {
  steps: FFFormStep[];
  onSubmit: () => void | Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  isSubmitting?: boolean;
  /** An error from saving (shown above the buttons on the last step). */
  error?: string | null;
  ariaLabel: string;
}

/**
 * A long add/edit form split into screens that each fit the phone without scrolling (FF-176 N4): "Step 1 of 2",
 * Next checks that step's fields, Back returns, and the single Save sits on the last step only.
 */
const FFStepForm: React.FC<FFStepFormProps> = ({ steps, onSubmit, onCancel, submitLabel, isSubmitting = false, error, ariaLabel }) => {
  const [index, setIndex] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const isLast = index === steps.length - 1;
  const step = steps[index];

  const next = () => {
    const problem = step.validate?.();
    if (problem) { setStepError(problem); return; }
    setStepError(null);
    setIndex((current) => Math.min(current + 1, steps.length - 1));
  };

  const back = () => {
    setStepError(null);
    setIndex((current) => Math.max(current - 1, 0));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isLast) { next(); return; }
    const problem = step.validate?.();
    if (problem) { setStepError(problem); return; }
    void onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={ariaLabel} className="space-y-3">
      <div className="space-y-1.5">
        <p className="font-body text-xs font-semibold text-label-2">Step {index + 1} of {steps.length} · {step.title}</p>
        <div className="flex gap-1.5" aria-hidden="true">
          {steps.map((item, position) => (
            <span key={item.title} className={`h-1 flex-1 rounded-full ${position <= index ? 'bg-tint-text' : 'bg-fill-strong'}`} />
          ))}
        </div>
      </div>

      <FFFormCard>{step.content}</FFFormCard>

      {stepError ? <FFFormMessage ok={false}>{stepError}</FFFormMessage> : null}
      {isLast && error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}

      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={isSubmitting} onClick={index === 0 ? onCancel : back}>
          {index === 0 ? 'Cancel' : 'Back'}
        </FFButton>
        {isLast ? (
          <FFButton type="submit" isLoading={isSubmitting}>{submitLabel}</FFButton>
        ) : (
          <FFButton type="button" onClick={next}>Next</FFButton>
        )}
      </div>
    </form>
  );
};

export default FFStepForm;
