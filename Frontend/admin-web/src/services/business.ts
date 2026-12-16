import { EP } from '../config/api';
import { post, postForm, postBlob } from '../core/http';
import type { UploadPart } from '../core/http';
import { clean } from '../core/helpers';
import type { Client, Vendor, Project, Allocation, TeamMember, Task, Expense, Recurring, Entry, Reimb, ProjectPayment, ProjectLedger } from '../models/business';

/** clients, vendors, projects, expenses, payments. One function per endpoint. Files go as multipart; everything else as JSON. */

const docs = (files: File[]): UploadPart[] => files.map((file) => ({ field: 'documents', file }));
/** Create / update that may carry documents: JSON when there are none, multipart otherwise. Removed-file ids repeat the key. */
function save<T>(path: string, fields: Record<string, unknown>, files: File[] = [], fileField = 'documents') {
  if (!files.length) return post<T>(path, fields);
  return postForm<T>(path, fields, files.map((file) => ({ field: fileField, file })));
}

// ---- clients
export const clientList = (f: Record<string, unknown> = {}) => post<Client[]>(EP.clientList, clean(f));
export const clientDetail = (client_id: number) => post<Client>(EP.clientDetail, { client_id });
export const clientCreate = (f: Record<string, unknown>, files: File[] = []) => save<Client>(EP.clientCreate, clean(f), files);
export const clientUpdate = (client_id: number, f: Record<string, unknown>, files: File[] = []) => save<Client>(EP.clientUpdate, { client_id, ...f }, files);
export const clientDeactivate = (client_id: number) => post(EP.clientDeactivate, { client_id });

// ---- vendors
export const vendorList = (f: Record<string, unknown> = {}) => post<Vendor[]>(EP.vendorList, clean(f));
export const vendorDetail = (vendor_id: number) => post<Vendor>(EP.vendorDetail, { vendor_id });
export const vendorCreate = (f: Record<string, unknown>) => post<Vendor>(EP.vendorCreate, clean(f));
export const vendorUpdate = (vendor_id: number, f: Record<string, unknown>) => post<Vendor>(EP.vendorUpdate, { vendor_id, ...f });
export const vendorDeactivate = (vendor_id: number) => post(EP.vendorDeactivate, { vendor_id });

// ---- projects
export const projectList = (f: Record<string, unknown> = {}) => post<Project[]>(EP.projectList, clean(f));
export const projectDetail = (project_id: number) => post<Project>(EP.projectDetail, { project_id });
export const projectCreate = (f: Record<string, unknown>, files: File[] = []) => save<Project>(EP.projectCreate, clean(f), files);
export const projectUpdate = (project_id: number, f: Record<string, unknown>, files: File[] = []) => save<Project>(EP.projectUpdate, { project_id, ...f }, files);
export const projectDeactivate = (project_id: number) => post(EP.projectDeactivate, { project_id });

// ---- team allocation
export const teamList = (f: Record<string, unknown> = {}) => post<Allocation[]>(EP.teamList, clean(f));
export const projectTeam = (project_id: number) => post<{ project?: unknown; team?: TeamMember[] } | TeamMember[]>(EP.projectTeam, { project_id });
export const employeeProjects = (employee_id: number) => post<unknown>(EP.employeeProjects, { employee_id });
export const teamCreate = (f: Record<string, unknown>) => post<Allocation>(EP.teamCreate, clean(f));
export const teamUpdate = (allocation_id: number, f: Record<string, unknown>) => post<Allocation>(EP.teamUpdate, { allocation_id, ...f });
export const teamDeactivate = (allocation_id: number) => post(EP.teamDeactivate, { allocation_id });
export const assignHead = (allocation_id: number) => post(EP.assignHead, { allocation_id });

// ---- what a non-admin sees: projects they are allocated to (any role) or head, and one project's team
export interface MyAllocation { id: number; project_id: number; project_name: string; project_role: string; is_project_head: boolean }
export const myProjects = (headOnly: boolean) => post<{ project_count: number; projects: MyAllocation[] }>(headOnly ? EP.myProjectsHead : EP.myProjects, {});
export interface MyTeamMember { allocation_id: number; employee_id: number; employee_code: string; name: string; designation?: string; project_role?: string; is_project_head: boolean }
export interface MyProjectFull {
  id: number; project_code?: string; project_name: string; client_name?: string; project_type?: string | null; description?: string | null;
  start_date?: string | null; end_date?: string | null; deadline?: string | null; priority?: string; status?: string; live_url?: string | null;
  documents?: { id: number; title: string; file: string }[]; project_head?: { name: string; project_role: string } | null; team: MyTeamMember[];
  my_role?: { project_role: string; is_project_head: boolean } | null;
}
export const myProjectDetail = (project_id: number) => post<MyProjectFull>(EP.myProjectDetail, { project_id });
/** Tasks given to the logged-in employee (any employee may call it). */
export interface MyTask { id: number; project_id: number; project_name: string; project_code?: string; title: string; description: string | null; status: import('../models/business').TaskStatus; priority: string; due_date: string | null; estimated_hours: string | null; actual_hours: string | null; completed_at: string | null }
export const myTasks = (f: Record<string, unknown> = {}) => post<{ task_count: number; tasks: MyTask[] }>(EP.myTasks, clean(f));

// ---- tasks
export const taskList = (f: Record<string, unknown> = {}) => post<Task[]>(EP.taskList, clean(f));
export const taskDetail = (task_id: number) => post<Task>(EP.taskDetail, { task_id });
export const taskCreate = (f: Record<string, unknown>) => post<Task>(EP.taskCreate, clean(f));
export const taskUpdate = (task_id: number, f: Record<string, unknown>) => post<Task>(EP.taskUpdate, { task_id, ...f });
export const taskRate = (task_id: number, rating: number, comment?: string) => post<Task>(EP.taskRate, clean({ task_id, rating, comment }));
export const taskStatus = (task_id: number, status: string, actual_hours?: string) => post<Task>(EP.taskStatus, clean({ task_id, status, actual_hours }));
export const taskDeactivate = (task_id: number) => post(EP.taskDeactivate, { task_id });

// ---- company expenses
export const expenseList = (f: Record<string, unknown> = {}) => post<Expense[]>(EP.expenseList, clean(f));
export const expenseDetail = (expense_id: number) => post<Expense>(EP.expenseDetail, { expense_id });
export const expenseCreate = (f: Record<string, unknown>, files: File[] = []) => save<Expense>(EP.expenseCreate, f, files);
export const expenseUpdate = (expense_id: number, f: Record<string, unknown>, files: File[] = []) => save<Expense>(EP.expenseUpdate, { expense_id, ...f }, files);
export const expenseDeactivate = (expense_id: number) => post(EP.expenseDeactivate, { expense_id });

// ---- recurring expenses and their monthly entries
export const recurringList = (f: Record<string, unknown> = {}) => post<Recurring[]>(EP.recurringList, clean(f));
export const recurringDetail = (recurring_expense_id: number) => post<Recurring>(EP.recurringDetail, { recurring_expense_id });
export const recurringCreate = (f: Record<string, unknown>) => post<Recurring>(EP.recurringCreate, f);
export const recurringUpdate = (recurring_expense_id: number, f: Record<string, unknown>) => post<Recurring>(EP.recurringUpdate, { recurring_expense_id, ...f });
export const recurringDeactivate = (recurring_expense_id: number) => post(EP.recurringDeactivate, { recurring_expense_id });
export const entryCreate = (f: Record<string, unknown>, files: File[] = []) => save<Entry>(EP.entryCreate, f, files);
export const entryUpdate = (entry_id: number, f: Record<string, unknown>, files: File[] = []) => save<Entry>(EP.entryUpdate, { entry_id, ...f }, files);
export const entryDelete = (entry_id: number) => post(EP.entryDeactivate, { entry_id });

// ---- reimbursements
export const reimbList = (f: Record<string, unknown> = {}) => post<Reimb[]>(EP.reimbList, clean(f));
export const reimbDetail = (reimbursement_id: number) => post<Reimb>(EP.reimbDetail, { reimbursement_id });
export const reimbReview = (reimbursement_id: number, approve: boolean, note: string) =>
  post<Reimb>(EP.reimbReview, approve ? clean({ reimbursement_id, approve, review_notes: note }) : { reimbursement_id, approve, rejection_reason: note });
export const reimbPay = (reimbursement_id: number, f: Record<string, unknown>) => post<Reimb>(EP.reimbPay, clean({ reimbursement_id, ...f }));

// ---- project payments
export const ppList = (f: Record<string, unknown> = {}) => post<ProjectPayment[]>(EP.ppList, clean(f));
export const ppByProject = (project_id: number) => post<ProjectLedger>(EP.ppByProject, { project_id });
export const ppCreate = (f: Record<string, unknown>, files: File[] = []) => save<ProjectPayment>(EP.ppCreate, f, files);
export const ppUpdate = (payment_id: number, f: Record<string, unknown>, files: File[] = []) => save<ProjectPayment>(EP.ppUpdate, { payment_id, ...f }, files);
export const ppCancel = (payment_id: number) => post(EP.ppCancel, { payment_id });
export const txCreate = (f: Record<string, unknown>) => post(EP.txCreate, clean(f));
export const txUpdate = (transaction_id: number, status: 'REFUNDED' | 'CANCELLED', notes?: string) => post(EP.txUpdate, clean({ transaction_id, status, notes }));
export const ppReminder = (project_ids: number[], include_transaction_history: boolean) => post(EP.ppReminder, { project_ids, include_transaction_history });
export const ppInvoice = (project_id: number) => postBlob(EP.ppInvoice, { project_id });
export { docs };
