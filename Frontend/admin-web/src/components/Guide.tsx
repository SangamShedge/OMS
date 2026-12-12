import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, Lightbulb } from 'lucide-react';

/** Collapsible "How this works" box: plain-words instructions for a page. Remembers nothing; open by default when `open`. */
export function Guide({ title = 'How this works', open = false, children }: { title?: string; open?: boolean; children: ReactNode }) {
  const [show, setShow] = useState(open);
  return (
    <div className={`guide ${show ? 'open' : ''}`}>
      <button type="button" className="guide-head" aria-expanded={show} onClick={() => setShow(!show)}>
        <Lightbulb size={16} /> <span>{title}</span> <ChevronDown size={16} className="chev" />
      </button>
      {show && <div className="guide-body">{children}</div>}
    </div>
  );
}

export interface Step { label: string; hint?: string; state: 'done' | 'current' | 'todo' }

/** Horizontal numbered steps (wizard / run progress). */
export function Stepper({ steps, progressLabel }: { steps: Step[]; progressLabel?: string }) {
  return (
    <div className="stack-sm">
    {progressLabel && <CompletionProgress label={progressLabel} completed={steps.filter((step) => step.state === 'done').length} total={steps.length} />}
    <ol className="stepper">
      {steps.map((s, i) => (
        <li key={s.label} className={s.state} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="bubble">{s.state === 'done' ? '✓' : i + 1}</span>
          <span className="txt"><b>{s.label}</b>{s.hint && <small>{s.hint}</small>}</span>
        </li>
      ))}
    </ol>
    </div>
  );
}

export function CompletionProgress({ label, completed, total }: { label: string; completed: number; total: number }) {
  const percent = total > 0 ? Math.round(100 * completed / total) : 0;
  return <div className="completion-progress">
    <div className="row-between"><span>{label}</span><b>{percent}%</b></div>
    <progress aria-label={label} value={percent} max={100} />
  </div>;
}
