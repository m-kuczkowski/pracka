import type { Report } from '../domain';
export interface NotificationService {
  notify(report: Report): Promise<void>;
}
export class DisabledNotifications implements NotificationService {
  async notify(_report: Report): Promise<void> {
    /* Reports remain the primary output; no sending credentials or provider configured. */
  }
}
export async function notifyAfterSave(
  report: Report,
  service: NotificationService = new DisabledNotifications(),
) {
  if (service instanceof DisabledNotifications) return { sent: false, disabled: true };
  try {
    await service.notify(report);
    return { sent: true, disabled: false };
  } catch {
    return { sent: false, disabled: false };
  }
}
