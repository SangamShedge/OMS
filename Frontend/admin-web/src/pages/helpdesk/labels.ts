import type { TicketPriority, TicketStatus } from '../../models/helpdesk';

/** Plain words for ticket statuses, priorities and the status buttons. */
export const STATUS_TEXT: Record<TicketStatus, string> = { OPEN: 'Open', IN_PROGRESS: 'In progress', ON_HOLD: 'On hold', RESOLVED: 'Resolved', CLOSED: 'Closed' };
export const PRIORITY_TEXT: Record<TicketPriority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' };
export const PRIORITY_TONE: Record<TicketPriority, 'neutral' | 'info' | 'pending' | 'bad'> = { LOW: 'neutral', MEDIUM: 'info', HIGH: 'pending', URGENT: 'bad' };

/** The button text for moving a ticket to a status. `raiser` = the person who raised it (wording differs for them). */
export function moveText(to: TicketStatus, from: TicketStatus, raiser: boolean): { label: string; hint: string } {
  switch (to) {
    case 'IN_PROGRESS': return from === 'RESOLVED' ? { label: 'Work on it again', hint: 'The problem is not solved yet.' } : { label: 'Start work', hint: 'Tell the person you are working on it.' };
    case 'ON_HOLD': return { label: 'Put on hold', hint: 'Waiting for something (a part, an answer…). Say what in the note.' };
    case 'RESOLVED': return { label: 'Mark resolved', hint: 'The problem is solved. The person can confirm or reopen it.' };
    case 'CLOSED': return raiser && from === 'RESOLVED' ? { label: 'Confirm and close', hint: 'The problem is solved. A closed ticket cannot be changed.' }
      : raiser ? { label: 'Withdraw ticket', hint: 'You no longer need this. A closed ticket cannot be changed.' } : { label: 'Close ticket', hint: 'A closed ticket cannot be changed or answered.' };
    case 'OPEN': return { label: 'Reopen', hint: 'The problem is not solved. Say what is still wrong.' };
    default: return { label: to, hint: '' };
  }
}
