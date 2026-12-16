import { Download, Star } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Async } from '../../components/EmptyState';
import { BackLink, Card } from '../../components/Page';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fmtDateTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/engagement';
import './engagement.css';

const pct = (v: number | string) => `${Number(v).toFixed(0)}%`;
const who = (e: unknown) => (typeof e === 'string' ? e : (e as { name?: string } | null)?.name ?? '');

export default function SurveyResults() {
  const { id: code } = useParams();
  const id = decodeId(code);
  const toast = useToast();
  const q = useApi(() => (id ? svc.surveyResults(id) : Promise.resolve({ ok: false, status: 404, message: 'This link is not valid.', data: null, errors: {}, raw: {} })), [id]);
  const r = q.data;
  async function excel() { if (!id) return; const f = await svc.surveyResultsFile(id); if (!f.ok || !f.data) { toast.err(explain(f)); return; } downloadBlob(f.data.blob, f.data.filename); }
  return (
    <div className="eng-page">
      <BackLink to="/engagement">Surveys and polls</BackLink>
      <Async loading={q.loading} error={q.error} hasData={!!r} onRetry={q.retry}>
        {r && <div className="stack">
          <Card>
            <div className="row-between"><div><h2 style={{ margin: 0 }}>{r.title}</h2><div className="small muted">{r.kind === 'POLL' ? 'Poll' : 'Survey'} · {r.status === 'ACTIVE' ? 'Open' : 'Closed'}</div></div>
              <button className="btn" onClick={() => void excel()}><Download size={15} /> Download Excel</button></div>
            <div className="var-tiles" style={{ marginTop: 12 }}>
              <div className="var-tile"><span className="muted small">Answers</span><b>{r.responses}</b></div>
              <div className="var-tile"><span className="muted small">Asked</span><b>{r.audience}</b></div>
              <div className="var-tile"><span className="muted small">Response rate</span><b>{pct(r.response_rate)}</b></div>
              <div className="var-tile"><span className="muted small">Names</span><b>{r.is_anonymous ? 'Hidden' : 'Shown'}</b></div>
            </div>
          </Card>
          {r.questions.map((x, i) => (
            <Card key={x.question_id}>
              <h3>{i + 1}. {x.text}</h3><div className="small muted">{x.answered} answered</div>
              {x.options && <div className="dist" style={{ marginTop: 10 }}>{x.options.map((o) => <div className="dist-row" key={o.index} style={{ gridTemplateColumns: 'minmax(80px, 200px) 1fr 64px' }}><span>{o.option}</span><div className="dist-bar"><i style={{ width: pct(o.percent) }} /></div><b>{o.count} · {pct(o.percent)}</b></div>)}</div>}
              {x.qtype === 'RATING' && <div style={{ marginTop: 10 }}>
                <div className="score-big">{x.average == null ? '—' : Number(x.average).toFixed(1)} <Star size={20} fill="#f59e0b" color="#f59e0b" /></div>
                <div className="dist" style={{ marginTop: 8 }}>{[...(x.distribution ?? [])].sort((a, b) => b.rating - a.rating).map((d) => <div className="dist-row" key={d.rating}><span>{d.rating} star</span><div className="dist-bar"><i style={{ width: `${(d.count / Math.max(1, x.answered)) * 100}%` }} /></div><b>{d.count}</b></div>)}</div></div>}
              {x.texts && <ul className="plain-list" style={{ marginTop: 10 }}>{x.texts.length === 0 ? <li className="muted">No written answers.</li> : x.texts.map((t, k) => <li key={k} className="eng-text">“{t.text}”{who(t.employee) && <span className="muted small"> — {who(t.employee)}</span>}</li>)}</ul>}
            </Card>
          ))}
          {r.by_department.length > 0 && <Card><h3>By department</h3><div className="table-wrap"><table className="table small"><tbody>{r.by_department.map((d) => <tr key={d.department}><td>{d.department}</td><td>{d.responses}</td></tr>)}</tbody></table></div>
            {r.is_anonymous && <div className="small muted">Groups with fewer than 3 answers are not shown, to keep answers anonymous.</div>}</Card>}
          {r.respondents && r.respondents.length > 0 && <Card><h3>Who answered</h3><div className="table-wrap"><table className="table small"><tbody>{r.respondents.map((p, k) => <tr key={k}><td>{who(p.employee)}</td><td>{fmtDateTime(p.submitted_at)}</td></tr>)}</tbody></table></div></Card>}
          {r.is_anonymous && <ToneBadge tone="info">Anonymous: nobody can see who answered what.</ToneBadge>}
        </div>}
      </Async>
    </div>
  );
}
