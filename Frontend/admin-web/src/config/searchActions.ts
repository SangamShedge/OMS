import { CalendarPlus, FilePlus2, Play, UserPlus, Megaphone, Receipt, Laptop, DoorOpen, KeyRound, Palette, UserCircle, Gift, ShieldCheck } from 'lucide-react';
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
  { title: 'Change my password', where: 'Account', to: '/change-password', icon: KeyRound, keywords: 'security sign in' },
  { title: 'Set up an authenticator app (2-step sign-in)', where: 'Account › Sign-in security', to: '/security', icon: ShieldCheck, keywords: '2fa otp two factor google recovery codes trusted devices' },
  { title: 'Change theme and colours', where: 'Account › Appearance', to: '/appearance', icon: Palette, keywords: 'dark mode light sidebar' },
  { title: 'My profile', where: 'Account', to: '/profile', icon: UserCircle, keywords: 'photo name' },
];
