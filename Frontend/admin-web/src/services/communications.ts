import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import type { UploadPart } from '../core/http';
import { clean } from '../core/helpers';
import type { Announcement, ChatPage, NotificationPage, PostingPermission } from '../models/communications';

/** communications app. Notifications are for every user; announcements need announcement.manage; chat is per project. */

export const notifList = (f: { unread_only?: boolean; limit?: number; before_id?: number } = {}) => post<NotificationPage>(EP.notifList, clean(f));
async function updateNotifications<T>(path: string, body: Record<string, unknown>) {
  const result = await post<T>(path, body);
  if (result.ok) window.dispatchEvent(new Event('hrms-notifications-read'));
  return result;
}
export const notifRead = (notification_ids: number[]) => updateNotifications<{ updated_count: number }>(EP.notifRead, { notification_ids });
export const notifReadAll = () => updateNotifications<{ updated_count: number }>(EP.notifReadAll, {});
export const notifCount = () => post<{ unread_count: number }>(EP.notifCount, {});
export const registerWebDevice = (token: string) =>
  post<{ id: number; device_type: 'WEB'; is_active: boolean }>(EP.deviceTokenRegister, { token, device_type: 'WEB' });
export const notifDelete = (notification_ids: number[]) => updateNotifications<{ deleted_count: number }>(EP.notifDelete, { notification_ids });

export const annList = (f: { priority?: string; is_pinned?: boolean; is_active?: boolean; search?: string } = {}) => post<Announcement[]>(EP.annList, clean(f));
export const annMy = (priority?: string) => post<Announcement[]>(EP.annMy, clean({ priority }));
export const annCreate = (f: Record<string, unknown>, files: File[] = []) =>
  postForm<Announcement>(EP.annCreate, f, files.map((file): UploadPart => ({ field: 'attachments', file })));
export const annUpdate = (announcement_id: number, f: Record<string, unknown>, files: File[] = []) =>
  postForm<Announcement>(EP.annUpdate, { announcement_id, ...f }, files.map((file): UploadPart => ({ field: 'attachments', file })));
export const annDeactivate = (announcement_id: number) => post(EP.annDeactivate, { announcement_id });

export const chatMessages = (f: { project_id: number; since_id?: number; before_id?: number; limit?: number }) => post<ChatPage>(EP.chatMessages, clean(f));
export const chatSend = (project_id: number, body: string, files: File[] = []) =>
  postForm(EP.chatSend, { project_id, body }, files.map((file): UploadPart => ({ field: 'attachments', file })));
export const chatDelete = (message_id: number) => post(EP.chatDelete, { message_id });
export const chatSettingsGet = (project_id: number) => post<{ project_id: number; project_name: string; posting_permission: PostingPermission }>(EP.chatSettings, { project_id });
export const chatSettingsSave = (project_id: number, posting_permission: PostingPermission) =>
  post<{ posting_permission: PostingPermission }>(EP.chatSettings, { project_id, posting_permission });
