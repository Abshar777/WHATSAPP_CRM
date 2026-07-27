'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { FormField } from '@/components/FormField';
import { email as emailRule, minLength, required, runValidators, type Validator } from '@/lib/validation';

const RULES: Record<'organizationName' | 'name' | 'email' | 'password', Validator[]> = {
  organizationName: [required('Organization name'), minLength(2, 'Organization name')],
  name: [required('Your name'), minLength(2, 'Your name')],
  email: [required('Email'), emailRule],
  password: [required('Password'), minLength(8, 'Password')],
};

type Field = keyof typeof RULES;

export default function SignupPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = useState({ organizationName: '', name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string | null>>>({});
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (field: Field, value: string) => runValidators(value, RULES[field]);

  function onChange(field: Field, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    if (touched[field]) setErrors((e) => ({ ...e, [field]: validate(field, value) }));
  }
  function onBlur(field: Field) {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors((e) => ({ ...e, [field]: validate(field, form[field]) }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = Object.fromEntries(
      (Object.keys(RULES) as Field[]).map((k) => [k, validate(k, form[k])]),
    ) as Record<Field, string | null>;
    setErrors(next);
    setTouched({ organizationName: true, name: true, email: true, password: true });
    if (Object.values(next).some(Boolean)) return;

    setError('');
    setLoading(true);
    try {
      await register(form);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900">Create your workspace</h1>
      <p className="mt-1 text-sm text-gray-500">Start with the admin account for your team.</p>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <FormField
          label="Organization name"
          placeholder="Delta Digital School"
          value={form.organizationName}
          error={touched.organizationName ? errors.organizationName : null}
          onChange={(v) => onChange('organizationName', v)}
          onBlur={() => onBlur('organizationName')}
        />
        <FormField
          label="Your name"
          autoComplete="name"
          placeholder="Admin User"
          value={form.name}
          error={touched.name ? errors.name : null}
          onChange={(v) => onChange('name', v)}
          onBlur={() => onBlur('name')}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={form.email}
          error={touched.email ? errors.email : null}
          onChange={(v) => onChange('email', v)}
          onBlur={() => onBlur('email')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use at least 8 characters."
          value={form.password}
          error={touched.password ? errors.password : null}
          onChange={(v) => onChange('password', v)}
          onBlur={() => onBlur('password')}
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-brand py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {loading ? 'Creating…' : 'Create workspace'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand-dark hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
