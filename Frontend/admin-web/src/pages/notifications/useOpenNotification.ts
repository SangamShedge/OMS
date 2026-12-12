import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../core/auth';
import { useToast } from '../../components/Toast';
import * as svc from '../../services/communications';
import type { Notification } from '../../models/communications';
import { targetOf } from './deepLink';

/**
 * Click on a notification: mark it read (if unread) and go to its page.
 * If the page needs a permission the user lacks, they stay where they are and are told why.
 * Returns true when it navigated.
 */
export function useOpenNotification() {
  const nav = useNavigate();
  const { canAny } = useAuth();
  const toast = useToast();
  return async (n: Notification): Promise<boolean> => {
    if (!n.is_read) { n.is_read = true; void svc.notifRead([n.id]); }
    const t = targetOf(n);
    if (!t) return false;
    if (!canAny(t.anyOf)) { toast.err('You do not have access to the page this notification points to.'); return false; }
    nav(t.path);
    return true;
  };
}
