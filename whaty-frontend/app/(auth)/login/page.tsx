'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { FormField } from '@/components/FormField';
import { email as emailRule, required, runValidators, type Validator } from '@/lib/validation';

const RULES: Record<'email' | 'password', Validator[]> = {
  email: [required('Email'), emailRule],
  password: [required('Password')],
};

type Field = keyof typeof RULES;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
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
    const next = { email: validate('email', form.email), password: validate('password', form.password) };
    setErrors(next);
    setTouched({ email: true, password: true });
    if (next.email || next.password) return;

    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900">Welcome back</h1>
      <p className="mt-1 text-sm text-gray-500">Log in to your Delta Connect workspace.</p>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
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
          autoComplete="current-password"
          placeholder="••••••••"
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
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-500">
        No account?{' '}
        <Link href="/signup" className="font-medium text-brand-dark hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
