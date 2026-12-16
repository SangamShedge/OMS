import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Catches a crash inside one page so the sidebar and top bar stay usable.
 * AppShell keys it by path, so moving to another page clears the error.
 */
export class PageBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page crashed:', error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card page-crash" role="alert">
        <span className="page-crash-ico"><AlertTriangle size={22} /></span>
        <div>
          <h3>This page could not be shown</h3>
          <p className="muted">Something in the data it received was not what it expected. Your work elsewhere is safe. Try again; if it keeps happening, tell your admin which page it was.</p>
          <div className="row-actions">
            <button className="btn btn-primary" onClick={() => this.setState({ error: null })}><RotateCcw size={15} /> Try again</button>
            <button className="btn" onClick={() => { window.location.href = '/dashboard'; }}>Go to Home</button>
          </div>
        </div>
      </div>
    );
  }
}
