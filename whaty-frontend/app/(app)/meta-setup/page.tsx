'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface WabaStatus {
  connected: boolean;
  phoneNumberId?: string;
  wabaId?: string | null;
  displayPhoneNumber?: string | null;
  verifiedName?: string | null;
  qualityRating?: string | null;
}

interface WebhookConfig {
  path: string;
  verifyToken: string;
  note: string;
}

interface SendResult {
  id: string;
  status: string;
  waMessageId: string | null;
}

interface EmbeddedConfig {
  enabled: boolean;
  appId: string | null;
  configId: string | null;
  graphVersion: string;
}

declare global {
  interface Window {
    FB?: {
      init: (opts: Record<string, unknown>) => void;
      login: (cb: (r: { authResponse?: { code?: string } }) => void, opts: Record<string, unknown>) => void;
    };
    fbAsyncInit?: () => void;
  }
}

export default function MetaSetupPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [status, setStatus] = useState<WabaStatus | null>(null);
  const [webhook, setWebhook] = useState<WebhookConfig | null>(null);

  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ phoneNumberId?: string; wabaId?: string; accessToken?: string }>({});
  const [touched, setTouched] = useState<{ phoneNumberId?: boolean; wabaId?: boolean; accessToken?: boolean }>({});

  // Validate a single connect-form field. Returns an error string, or '' if valid.
  function validateField(name: 'phoneNumberId' | 'wabaId' | 'accessToken', raw: string): string {
    const v = raw.trim();
    if (name === 'phoneNumberId') {
      if (!v) return 'Phone number ID is required.';
      if (!/^\d+$/.test(v)) return 'Must be numbers only (no spaces or letters).';
      if (v.length < 10 || v.length > 20) return 'Should be 10–20 digits.';
    }
    if (name === 'wabaId') {
      if (!v) return ''; // optional
      if (!/^\d+$/.test(v)) return 'Must be numbers only.';
      if (v.length < 10 || v.length > 20) return 'Should be 10–20 digits.';
    }
    if (name === 'accessToken') {
      if (!v) return 'Access token is required.';
      if (/\s/.test(v)) return 'Token should not contain spaces.';
      if (v.length < 20) return 'This looks too short for a Meta access token.';
    }
    return '';
  }

  function runFieldValidation(name: 'phoneNumberId' | 'wabaId' | 'accessToken', value: string) {
    setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  }

  const [testPhone, setTestPhone] = useState('');
  const [testResult, setTestResult] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const [embedded, setEmbedded] = useState<EmbeddedConfig | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [esBusy, setEsBusy] = useState(false);
  const [esError, setEsError] = useState('');
  // Session info (phone_number_id + waba_id) arrives via a window message during signup.
  const sessionInfo = useRef<{ phoneNumberId?: string; wabaId?: string }>({});

  async function loadStatus() {
    try {
      setStatus(await api<WabaStatus>('/waba/status'));
    } catch {
      setStatus({ connected: false });
    }
  }

  useEffect(() => {
    loadStatus();
    api<WebhookConfig>('/waba/webhook-config').then(setWebhook).catch(() => undefined);
    api<EmbeddedConfig>('/waba/embedded-config').then(setEmbedded).catch(() => undefined);
  }, []);

  // Load the Facebook SDK once we know Embedded Signup is enabled.
  useEffect(() => {
    if (!embedded?.enabled || !embedded.appId) return;
    const onMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith('facebook.com')) return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'WA_EMBEDDED_SIGNUP' && data.event === 'FINISH') {
          sessionInfo.current = { phoneNumberId: data.data?.phone_number_id, wabaId: data.data?.waba_id };
        }
      } catch {
        /* non-JSON messages are not ours */
      }
    };
    window.addEventListener('message', onMessage);

    if (!document.getElementById('facebook-jssdk')) {
      window.fbAsyncInit = () => {
        window.FB?.init({ appId: embedded.appId, autoLogAppEvents: true, xfbml: false, version: embedded.graphVersion });
      };
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.crossOrigin = 'anonymous';
      document.body.appendChild(script);
    }
    return () => window.removeEventListener('message', onMessage);
  }, [embedded]);

  function launchEmbeddedSignup() {
    setEsError('');
    if (!window.FB || !embedded?.configId) {
      setEsError('Facebook SDK not ready yet — try again in a moment.');
      return;
    }
    sessionInfo.current = {};
    // NOTE: the FB.login callback must be a plain (non-async) function — the SDK
    // rejects async callbacks. Kick the async work off with .then() instead.
    window.FB.login(
      (response) => {
        const code = response.authResponse?.code;
        const { phoneNumberId, wabaId } = sessionInfo.current;
        if (!code || !phoneNumberId || !wabaId) {
          setEsError('Signup was cancelled or did not return a number.');
          return;
        }
        setEsBusy(true);
        api<WabaStatus>('/waba/embedded-signup', {
          method: 'POST',
          body: JSON.stringify({ code, phoneNumberId, wabaId }),
        })
          .then((next) => setStatus(next))
          .catch((err) => setEsError(err instanceof Error ? err.message : 'Onboarding failed'))
          .finally(() => setEsBusy(false));
      },
      {
        config_id: embedded.configId,
        response_type: 'code',
        override_default_response_type: true,
        extras: { setup: {}, sessionInfoVersion: '3' },
      },
    );
  }

  async function connect(e: FormEvent) {
    e.preventDefault();
    // Validate every field first; block submit and surface inline errors if any fail.
    const errs = {
      phoneNumberId: validateField('phoneNumberId', phoneNumberId),
      wabaId: validateField('wabaId', wabaId),
      accessToken: validateField('accessToken', accessToken),
    };
    setFieldErrors(errs);
    setTouched({ phoneNumberId: true, wabaId: true, accessToken: true });
    if (errs.phoneNumberId || errs.wabaId || errs.accessToken) return;

    setConnecting(true);
    setConnectError('');
    try {
      const next = await api<WabaStatus>('/waba/connect', {
        method: 'POST',
        body: JSON.stringify({
          phoneNumberId: phoneNumberId.trim(),
          accessToken: accessToken.trim(),
          ...(wabaId.trim() ? { wabaId: wabaId.trim() } : {}),
        }),
      });
      setStatus(next);
      setAccessToken('');
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect() {
    if (!window.confirm('Disconnect this WhatsApp number? Sending will stop until you reconnect.')) return;
    await api('/waba/disconnect', { method: 'DELETE' });
    await loadStatus();
  }

  async function sendTest(e: FormEvent) {
    e.preventDefault();
    setSendingTest(true);
    setTestResult('');
    try {
      const res = await api<SendResult>('/messages/send', {
        method: 'POST',
        body: JSON.stringify({
          to: testPhone.replace(/\D/g, ''),
          type: 'template',
          template: { name: 'hello_world', language: 'en_US' },
        }),
      });
      setTestResult(`✓ Sent (${res.status}) — id ${res.waMessageId ?? res.id}`);
    } catch (err) {
      setTestResult(`✗ ${err instanceof Error ? err.message : 'send failed'}`);
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Meta Setup</h1>
        <p className="text-sm text-gray-500">
          Connect your WhatsApp Business number (Cloud API) to start sending and receiving messages.
        </p>
      </div>

      {/* Connection status */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Connection</h2>
          {status === null ? (
            <span className="text-xs text-gray-400">loading…</span>
          ) : status.connected ? (
            <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand-dark">
              ● Connected
            </span>
          ) : (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-500">
              ○ Not connected
            </span>
          )}
        </div>

        {status?.connected ? (
          <div className="mt-4 space-y-3">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-gray-500">Phone number</dt>
                <dd className="font-medium text-gray-900">{status.displayPhoneNumber ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Verified name</dt>
                <dd className="font-medium text-gray-900">{status.verifiedName ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Phone number ID</dt>
                <dd className="font-mono text-xs text-gray-700">{status.phoneNumberId}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Quality rating</dt>
                <dd className="font-medium text-gray-900">{status.qualityRating ?? '—'}</dd>
              </div>
            </dl>
            {user?.role === 'ADMIN' && (
              <button
                onClick={disconnect}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
              >
                Disconnect
              </button>
            )}
          </div>
        ) : (
          status !== null &&
          (canManage ? (
            <div className="mt-4 space-y-4">
              {/* Self-service Embedded Signup (primary path) */}
              {embedded?.enabled ? (
                <div className="rounded-lg border border-brand/30 bg-brand/5 p-4">
                  <p className="text-sm font-medium text-gray-900">Connect in one step</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Sign in with Facebook and pick your WhatsApp Business number — no tokens to copy.
                  </p>
                  <button
                    onClick={launchEmbeddedSignup}
                    disabled={esBusy}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#1877F2] px-4 py-2 text-sm font-medium text-white hover:bg-[#166fe0] disabled:opacity-50"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
                    {esBusy ? 'Connecting…' : 'Connect WhatsApp Business Account'}
                  </button>
                  {esError && <p className="mt-2 text-sm text-red-500">{esError}</p>}
                  <button
                    onClick={() => setShowManual((s) => !s)}
                    className="mt-3 block text-xs text-gray-500 underline hover:text-gray-700"
                  >
                    {showManual ? 'Hide manual setup' : 'Advanced: connect manually with a token'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  Tip: self-service one-click onboarding (Embedded Signup) activates once this server has a reviewed
                  Meta app configured. For now, connect manually below.
                </p>
              )}

              {(!embedded?.enabled || showManual) && (
            <form onSubmit={connect} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Phone number ID *</label>
                <input
                  value={phoneNumberId}
                  inputMode="numeric"
                  aria-invalid={Boolean(touched.phoneNumberId && fieldErrors.phoneNumberId)}
                  onChange={(e) => {
                    setPhoneNumberId(e.target.value);
                    if (touched.phoneNumberId) runFieldValidation('phoneNumberId', e.target.value);
                  }}
                  onBlur={(e) => {
                    setTouched((t) => ({ ...t, phoneNumberId: true }));
                    runFieldValidation('phoneNumberId', e.target.value);
                  }}
                  placeholder="e.g. 106540352242922"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    touched.phoneNumberId && fieldErrors.phoneNumberId
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-gray-300 focus:border-brand'
                  }`}
                />
                {touched.phoneNumberId && fieldErrors.phoneNumberId && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.phoneNumberId}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">WABA ID (optional)</label>
                <input
                  value={wabaId}
                  inputMode="numeric"
                  aria-invalid={Boolean(touched.wabaId && fieldErrors.wabaId)}
                  onChange={(e) => {
                    setWabaId(e.target.value);
                    if (touched.wabaId) runFieldValidation('wabaId', e.target.value);
                  }}
                  onBlur={(e) => {
                    setTouched((t) => ({ ...t, wabaId: true }));
                    runFieldValidation('wabaId', e.target.value);
                  }}
                  placeholder="WhatsApp Business Account ID"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    touched.wabaId && fieldErrors.wabaId
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-gray-300 focus:border-brand'
                  }`}
                />
                {touched.wabaId && fieldErrors.wabaId && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.wabaId}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Access token *</label>
                <input
                  value={accessToken}
                  type="password"
                  aria-invalid={Boolean(touched.accessToken && fieldErrors.accessToken)}
                  onChange={(e) => {
                    setAccessToken(e.target.value);
                    if (touched.accessToken) runFieldValidation('accessToken', e.target.value);
                  }}
                  onBlur={(e) => {
                    setTouched((t) => ({ ...t, accessToken: true }));
                    runFieldValidation('accessToken', e.target.value);
                  }}
                  placeholder="Permanent token from Meta Business settings"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    touched.accessToken && fieldErrors.accessToken
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-gray-300 focus:border-brand'
                  }`}
                />
                {touched.accessToken && fieldErrors.accessToken ? (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.accessToken}</p>
                ) : (
                  <p className="mt-1 text-xs text-gray-400">
                    Meta App → WhatsApp → API Setup. Credentials are validated against the Graph API before saving.
                  </p>
                )}
              </div>
              {connectError && <p className="text-sm text-red-500">{connectError}</p>}
              <button
                type="submit"
                disabled={connecting}
                className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-teal disabled:opacity-50"
              >
                {connecting ? 'Verifying with Meta…' : 'Connect number'}
              </button>
            </form>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">Ask an admin or manager to connect the number.</p>
          ))
        )}
      </div>

      {/* Webhook config */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Webhook</h2>
        <p className="mt-1 text-sm text-gray-500">
          Register this callback in Meta App → WhatsApp → Configuration so inbound messages reach your inbox.
        </p>
        {webhook && (
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-gray-500">Callback path (behind your public URL / ngrok)</dt>
              <dd className="font-mono text-xs text-gray-800">{webhook.path}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Verify token</dt>
              <dd className="font-mono text-xs text-gray-800">{webhook.verifyToken}</dd>
            </div>
          </dl>
        )}
      </div>

      {/* Test send */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Test message</h2>
        <p className="mt-1 text-sm text-gray-500">
          Sends the <code className="rounded bg-gray-100 px-1">hello_world</code> template — works even outside
          the 24-hour window.
        </p>
        <form onSubmit={sendTest} className="mt-3 flex gap-2">
          <input
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            required
            placeholder="Recipient, e.g. 9715xxxxxxxx"
            className="w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={sendingTest || !status?.connected}
            className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-teal disabled:opacity-50"
          >
            {sendingTest ? 'Sending…' : 'Send test'}
          </button>
        </form>
        {!status?.connected && <p className="mt-2 text-xs text-gray-400">Connect a number first.</p>}
        {testResult && (
          <p className={`mt-2 text-sm ${testResult.startsWith('✓') ? 'text-brand-dark' : 'text-red-500'}`}>
            {testResult}
          </p>
        )}
      </div>
    </div>
  );
}
