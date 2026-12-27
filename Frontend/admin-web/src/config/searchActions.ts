import { CalendarPlus, FilePlus2, Play, UserPlus, Megaphone, Receipt, Laptop, DoorOpen, KeyRound, Palette, UserCircle, Gift, ShieldCheck, CreditCard, HardDrive, Briefcase, Network, FileUp, ScanFace, LifeBuoy } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Things people want to DO, found by the search box (Ctrl+K). The path is where it starts; `anyOf` is the permission (empty = everyone). */
export interface SearchAction { title: string; where: string; to: string; icon: LucideIcon; anyOf?: string[]; keywords?: string }
export const ACTIONS: SearchAction[] = [
  { title: 'Add employee', where: 'People › Employees', to: '/employees/new', icon: UserPlus, anyOf: ['employee.update'], keywords: 'new hire create onboard' },
  { title: 'Add applicant', where: 'People › Recruitment', to: '/recruitment/applicants/new', icon: UserPlus, anyOf: ['applicant.create'], keywords: 'candidate new' },
  { title: 'Start a new pay run', where: 'Payroll › Pay runs', to: '/payroll/runs/new', icon: Play, anyOf: ['payroll.generate'], keywords: 'generate salary payroll month' },
  { title: 'Calculate a salary (calculator)', where: 'Payroll › Salary', to: '/payroll/calculator', icon: FilePlus2, anyOf: ['salary.assign', 'payroll.generate'], keywords: 'ctc gross what if' },
  { title: 'Give a compensatory off', where: 'Attendance & leave › Leave', to: '/leave/comp-off', icon: Gift, anyOf: ['leave.view_all', 'leave.approve'], keywords: 'comp off' },
  { title: 'Apply for leave on someone’s behalf', where: 'People › Employees', to: '/employees', icon: CalendarPlus, anyOf: ['leave.approve'], keywords: 'leave apply employee open' },
  { title: 'Post an announcement', where: 'Home › Announcements', to: '/announcements', icon: Megaphone, keywords: 'notice broadcast', anyOf: ['announcement.manage'] },
  { title: 'Add a company expense', where: 'Business › Expenses', to: '/expenses', icon: Receipt, anyOf: ['expense.manage'], keywords: 'bill spend' },
  { title: 'Add an asset', where: 'Office › Assets', to: '/assets', icon: Laptop, anyOf: ['asset.manage'], keywords: 'laptop device register' },
  { title: 'Register a visitor', where: 'Office › Front desk', to: '/visitors', icon: DoorOpen, anyOf: ['visitor.manage'], keywords: 'guest check in' },
  { title: 'Plan & billing: pay a bill or see invoices', where: 'Admin › Company account', to: '/settings/plan', icon: CreditCard, anyOf: ['settings.manage'], keywords: 'billing pay payment invoice subscription plan due renew' },
  { title: 'Upgrade or change plan', where: 'Admin › Company account', to: '/settings/plan', icon: CreditCard, anyOf: ['settings.manage'], keywords: 'upgrade downgrade plan modules limit employees trial' },
  { title: 'Check storage used', where: 'Admin › Company account', to: '/settings/storage', icon: HardDrive, anyOf: ['settings.manage'], keywords: 'storage space files quota disk' },
  { title: 'Turn on 2FA for the company', where: 'Admin › Company account › Security & 2FA', to: '/settings/security', icon: ShieldCheck, anyOf: ['settings.manage'], keywords: '2fa two factor otp security password lockout require' },
  { title: 'Post a job opening', where: 'People › Recruitment', to: '/recruitment/openings', icon: Briefcase, anyOf: ['applicant.update'], keywords: 'job vacancy hiring careers link share' },
  { title: 'Import attendance from a device file', where: 'Attendance › Import from device', to: '/attendance/import', icon: FileUp, keywords: 'biometric fingerprint machine zkteco essl punch log csv excel register upload import device attendance file' },
  { title: 'Face index for the kiosk', where: 'Attendance settings › Face-only kiosk', to: '/attendance-settings', icon: ScanFace, keywords: 'face recognition kiosk photo signature biometric face only' },
  { title: 'Team structure', where: 'People › Team structure', to: '/employees/team-structure', icon: Network, keywords: 'org chart organisation organization reporting manager hierarchy tree team who reports' },
  { title: 'Contact support (raise a ticket)', where: 'Help', to: '/help?new=1', icon: LifeBuoy, anyOf: ['support.raise', 'support.view_all'], keywords: 'ticket support problem issue bug help contact complaint not working error raise' },
  { title: 'Change my password', where: 'Account', to: '/change-password', icon: KeyRound, keywords: 'security sign in' },
  { title: 'Set up an authenticator app for 2FA', where: 'Account › My security & 2FA', to: '/security', icon: ShieldCheck, keywords: '2fa otp two factor google recovery codes trusted devices' },
  { title: 'Change theme and colours', where: 'Account › Appearance', to: '/appearance', icon: Palette, keywords: 'dark mode light sidebar' },
  { title: 'My profile', where: 'Account', to: '/profile', icon: UserCircle, keywords: 'photo name' },
];
