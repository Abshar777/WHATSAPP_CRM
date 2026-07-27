'use client';

interface FormFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: string;
  placeholder?: string;
  error?: string | null;
  autoComplete?: string;
  hint?: string;
}

/** Labelled input with inline validation error + accessible red state. */
export function FormField({
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder,
  error,
  autoComplete,
  hint,
}: FormFieldProps) {
  const invalid = Boolean(error);
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-1 ${
          invalid
            ? 'border-red-400 focus:border-red-400 focus:ring-red-400'
            : 'border-gray-300 focus:border-brand focus:ring-brand'
        }`}
      />
      {invalid ? (
        <span className="mt-1 block text-xs text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-gray-400">{hint}</span>
      ) : null}
    </label>
  );
}
