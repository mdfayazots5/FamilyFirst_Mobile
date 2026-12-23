/** iOS segmented control: two to four short, mutually exclusive choices. */
export default function FFSegmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-ff-sm bg-fill p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 rounded-[8px] px-2 font-body text-sm font-semibold transition-colors ${
            option.value === value ? 'bg-surface text-label shadow-card' : 'text-label-2'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
