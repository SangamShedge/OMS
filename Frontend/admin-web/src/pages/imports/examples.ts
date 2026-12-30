import type { ImportKind } from '../../models/imports';

/**
 * Example rows shown in the import window and offered as a filled sample CSV.
 * Headers are the template labels (the server also accepts the keys; case and spaces do not matter).
 * Keep in step with backend app/data_import/services.py COLUMNS.
 */
export interface ImportExample { headers: string[]; rows: string[][]; tips: string[] }

export const IMPORT_EXAMPLES: Record<ImportKind, ImportExample> = {
  EMPLOYEES: {
    headers: ['First name', 'Last name', 'Mobile', 'Email', 'Date of birth', 'Gender', 'Joining date', 'Department', 'Designation', 'Branch', 'Reporting manager', 'Employment type', 'Old staff number', 'PAN', 'Tax regime'],
    rows: [
      ['Ramesh', 'Patil', '9876543210', 'ramesh.patil@example.com', '1990-05-14', 'MALE', '2024-04-01', 'Sales', 'Sales Manager', 'Pune', '', 'FULL_TIME', 'ST-001', 'ABCDE1234F', 'NEW'],
      ['Sneha', 'Kulkarni', '9876543211', 'sneha.k@example.com', '1996-11-02', 'FEMALE', '2024-06-15', 'Sales', 'Sales Executive', 'Pune', 'ST-001', 'FULL_TIME', 'ST-002', 'BCDEF2345G', 'NEW'],
      ['Amit', 'Shah', '9876543212', 'amit.shah@example.com', '01-08-2001', 'MALE', '02-01-2025', 'Support', 'Support Executive', 'Mumbai', 'ST-001', 'INTERN', 'ST-003', '', 'OLD'],
    ],
    tips: [
      'Required: First name, Last name, Mobile (10 digits), Joining date. Email is needed when logins are created.',
      'Reporting manager: an employee code or an old staff number, also of a row above (Sneha and Amit report to Ramesh through ST-001).',
      'Department, designation, branch and access role must already exist; copy the names from the template’s “Lists” sheet.',
      'Leave out the employee code: everyone gets the next one automatically. Dates can be 2024-04-01 or 01-04-2024.',
    ],
  },
  LEAVE_BALANCES: {
    headers: ['Employee', 'Leave type', 'Opening balance', 'Leave year'],
    rows: [['ST-001', 'CL', '4.5', '2026'], ['ST-001', 'SL', '6', '2026'], ['QS002', 'CL', '2', '']],
    tips: [
      'Employee: the employee code or the old staff number.',
      'Leave type: its code or name, as on the “Lists” sheet. Opening balance in days; halves are fine.',
      'Leave year: leave empty for this year.',
    ],
  },
  SALARY: {
    headers: ['Employee', 'Salary structure', 'Effective from', 'Annual CTC', 'Monthly gross'],
    rows: [['ST-001', 'Standard', '2026-04-01', '600000', ''], ['ST-002', 'Standard', '2026-04-01', '', '35000'], ['QS003', 'Intern Stipend', '2026-04-01', '', '15000']],
    tips: [
      'Employee: the employee code or the old staff number. Salary structure: its name, as on the “Lists” sheet.',
      'Give the annual CTC or the monthly gross; the other is worked out.',
      'Effective from must be the first day of a payroll cycle, and it must not overlap an existing salary of that person.',
    ],
  },
  EXPENSES: {
    headers: ['Expense date', 'Title', 'Category', 'Amount', 'Vendor', 'Project', 'Payment status', 'Payment date', 'Payment method', 'Reference number'],
    rows: [
      ['05-12-2026', 'Office internet December', 'Utilities', '2360', 'Airtel', '', 'Paid', '06-12-2026', 'UPI', 'UTR123456'],
      ['10-12-2026', 'Printer cartridges', 'Office', '1850', '', '', 'Unpaid', '', '', ''],
      ['12-12-2026', 'Client visit cab', 'Travel', '640', '', 'Website revamp', 'Paid', '12-12-2026', 'Cash', ''],
    ],
    tips: [
      'Required: Expense date, Title, Category, Amount (more than 0, no ₹ sign).',
      'Category, payment method, vendor and project: copy the names from the template’s “Lists” sheet.',
      'Paid rows need a payment date and method; leave Payment status empty for Unpaid.',
      'Due date (optional) cannot be before the expense date.',
    ],
  },
};

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** The example as a CSV file (UTF-8 with BOM so Excel shows it correctly). */
export function exampleCsv(kind: ImportKind): Blob {
  const ex = IMPORT_EXAMPLES[kind];
  const text = [ex.headers, ...ex.rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  return new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
}
