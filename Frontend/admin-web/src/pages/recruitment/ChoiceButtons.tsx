import { Check } from 'lucide-react';

export function ChoiceButtons<T extends string>({
  label, value, options, onChange, inline,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  inline?: boolean;
}) {
  return (
    <div className={inline ? 'recruit-choice-inline' : 'field'}>
      {!inline && <span className="recruit-choice-label">{label}</span>}
      <div className="recruit-choices" role="group" aria-label={label}>
        {options.map((option) => (
          <button key={option.value} type="button" className="btn btn-sm recruit-choice"
            aria-pressed={value === option.value} onClick={() => {
              if (value !== option.value) onChange(option.value);
            }}>
            {value === option.value && <Check size={14} aria-hidden="true" />}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
