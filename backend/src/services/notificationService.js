import { NotFoundError } from '../errors/AppError.js';
import * as notifications from '../repositories/notificationRepository.js';

export const list = () => notifications.listNotifications();

export async function markRead(id) {
  const notification = await notifications.markNotificationRead(id);
  if (!notification) throw new NotFoundError('Notification not found');
  return notification;
}

