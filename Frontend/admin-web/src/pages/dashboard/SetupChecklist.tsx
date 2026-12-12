import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { Card } from '../../components/Page';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/employees';

/**
 * "Get started" list for a brand-new organization. The dashboard shows it only while the organization has just a few
 * people, so this card does its own small lookups only then (the normal dashboard needs a single call).
 */
export function SetupChecklist({ employees }: { employees: number }) {
  const { org } = useAuth(); const nav = useNavigate();
  const depts = useApi(() => svc.departmentList(), []);
  const desigs = useApi(() => svc.designationList(), []);
  if (!depts.data || !desigs.data) return null;
  const steps = [
    { label: 'Set your office location on the map (used for attendance)', done: !!org?.latitude, to: '/organization' },
    { label: 'Add a department', done: depts.data.length > 0, to: '/departments' },
    { label: 'Add a designation', done: desigs.data.length > 0, to: '/designations' },
    { label: 'Add your first employee', done: employees > 0, to: '/employees/new' },
  ];
  if (steps.every((s) => s.done)) return null;
  return (
    <Card>
      <h3>Get started</h3>
      <div className="setup-list">
        {steps.map((s) => (
          <button key={s.label} className={`setup-step ${s.done ? 'done' : ''}`} onClick={() => nav(s.to)}>
            {s.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}{s.label}
          </button>
        ))}
      </div>
    </Card>
  );
}
