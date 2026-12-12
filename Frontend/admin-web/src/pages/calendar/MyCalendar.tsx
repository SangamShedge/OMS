import { PageHeader, Card } from '../../components/Page';
import { MonthCalendar } from './MonthCalendar';

/** Calendar → My calendar: the logged-in employee's own month (calendar/employee/ + own attendance and leave). */
export default function MyCalendar() {
  return (
    <div className="page">
      <PageHeader title="My calendar" subtitle="Your shifts, holidays, weekly offs, attendance and leave in one place." />
      <Card><MonthCalendar /></Card>
    </div>
  );
}
