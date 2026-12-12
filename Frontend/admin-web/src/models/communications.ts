/** communications app: notifications, announcements, project chat. */
export interface Notification {
  id: number;
  event_code: string;
  title: string;
  body: string;
  reference_type: string | null;
  reference_id: number | null;
  priority: 'NORMAL' | 'HIGH';
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}
export interface NotificationPage { unread_count: number; notifications: Notification[]; has_more: boolean }

export type AnnouncementPriority = 'NORMAL' | 'HIGH' | 'URGENT';
export interface Attachment { id: number; title: string; file: string; created_at: string }
export interface Announcement {
  id: number; title: string; description: string; priority: AnnouncementPriority; is_pinned: boolean;
  expires_at: string | null; is_active: boolean; attachments: Attachment[];
  created_by_details: { id: number; name: string; email: string } | null; created_at: string; updated_at: string;
}

export type PostingPermission = 'ADMIN_ONLY' | 'ADMIN_AND_HEAD' | 'ALL_MEMBERS';
export interface ChatMessage {
  id: number; body: string; is_deleted: boolean; created_at: string;
  sender: { id: number; name: string; email: string; profile_photo: string | null; employee_code: string | null; role_label: string };
  attachments: Attachment[];
}
export interface ChatPage { project_id: number; posting_permission: PostingPermission; can_current_user_post: boolean; messages: ChatMessage[] }
