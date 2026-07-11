import { config } from '../config';
import { HttpError } from './errors';

/** Thin fetch client for the Meta Graph API (WhatsApp Cloud API). */

const GRAPH_URL = 'https://graph.facebook.com';

interface GraphErrorBody {
  error?: { message?: string; type?: string; code?: number; error_subcode?: number };
}

export async function graphRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${GRAPH_URL}/${config.WHATSAPP_API_VERSION}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & GraphErrorBody;
  if (!res.ok) {
    const detail = data?.error?.message ?? `HTTP ${res.status}`;
    // 4xx from Meta = bad credentials/request (client's fault) → 400; anything else → 502.
    const status = res.status >= 400 && res.status < 500 ? 400 : 502;
    throw new HttpError(status, `Meta Graph API: ${detail}`, 'GRAPH_API_ERROR');
  }
  return data;
}

export interface PhoneNumberInfo {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
}

/** Validates credentials by reading the phone number object. */
export function getPhoneNumberInfo(phoneNumberId: string, token: string) {
  return graphRequest<PhoneNumberInfo>(
    `/${phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`,
    token,
  );
}

export interface OAuthTokenResult {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}

/** Embedded Signup: exchange the FB.login `code` for a business access token. */
export async function exchangeCodeForToken(code: string, appId: string, appSecret: string): Promise<OAuthTokenResult> {
  const params = new URLSearchParams({ client_id: appId, client_secret: appSecret, code });
  const res = await fetch(`${GRAPH_URL}/${config.WHATSAPP_API_VERSION}/oauth/access_token?${params.toString()}`);
  const data = (await res.json().catch(() => ({}))) as OAuthTokenResult & GraphErrorBody;
  if (!res.ok || !data.access_token) {
    const detail = data?.error?.message ?? `HTTP ${res.status}`;
    const status = res.status >= 400 && res.status < 500 ? 400 : 502;
    throw new HttpError(status, `Meta OAuth: ${detail}`, 'GRAPH_OAUTH_ERROR');
  }
  return data;
}

/** Subscribe our app to a WABA's webhooks so inbound events flow to us. */
export function subscribeAppToWaba(wabaId: string, token: string) {
  return graphRequest<{ success?: boolean }>(`/${wabaId}/subscribed_apps`, token, { method: 'POST' });
}

/** Register a phone number on the Cloud API (needed for freshly-onboarded numbers). */
export function registerPhoneNumber(phoneNumberId: string, token: string, pin: string) {
  return graphRequest<{ success?: boolean }>(`/${phoneNumberId}/register`, token, {
    method: 'POST',
    body: JSON.stringify({ messaging_product: 'whatsapp', pin }),
  });
}

export interface SendMessageResult {
  messages?: { id: string }[];
}

export function sendGraphMessage(phoneNumberId: string, token: string, payload: Record<string, unknown>) {
  return graphRequest<SendMessageResult>(`/${phoneNumberId}/messages`, token, {
    method: 'POST',
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...payload }),
  });
}
