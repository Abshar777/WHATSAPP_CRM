import { describe, expect, test } from 'bun:test';
import { SERVICE_WINDOW_MS, isServiceWindowOpen, serviceWindowExpiresAt } from './window';

describe('24-hour service window', () => {
  const now = new Date('2026-07-09T12:00:00Z');

  test('closed when there was never an inbound message', () => {
    expect(isServiceWindowOpen(null, now)).toBe(false);
    expect(isServiceWindowOpen(undefined, now)).toBe(false);
  });

  test('open just after an inbound message', () => {
    expect(isServiceWindowOpen(new Date(now.getTime() - 1000), now)).toBe(true);
  });

  test('open just under 24h', () => {
    expect(isServiceWindowOpen(new Date(now.getTime() - SERVICE_WINDOW_MS + 1000), now)).toBe(true);
  });

  test('closed at exactly 24h', () => {
    expect(isServiceWindowOpen(new Date(now.getTime() - SERVICE_WINDOW_MS), now)).toBe(false);
  });

  test('closed after 24h', () => {
    expect(isServiceWindowOpen(new Date(now.getTime() - SERVICE_WINDOW_MS - 1), now)).toBe(false);
  });

  test('expiry is lastInboundAt + 24h', () => {
    const inbound = new Date('2026-07-08T15:30:00Z');
    expect(serviceWindowExpiresAt(inbound).toISOString()).toBe('2026-07-09T15:30:00.000Z');
  });
});
