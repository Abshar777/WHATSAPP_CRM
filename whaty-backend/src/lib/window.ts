/**
 * WhatsApp 24-hour customer-service window (Meta policy): free-form messages
 * may only be sent within 24h of the customer's last inbound message.
 * Outside the window, only pre-approved template messages are allowed.
 */
export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isServiceWindowOpen(
  lastInboundAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastInboundAt) return false;
  return now.getTime() - lastInboundAt.getTime() < SERVICE_WINDOW_MS;
}

export function serviceWindowExpiresAt(lastInboundAt: Date): Date {
  return new Date(lastInboundAt.getTime() + SERVICE_WINDOW_MS);
}
