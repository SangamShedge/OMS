import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessagesSquare, Search, X } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { ChatPanel } from './ChatPanel';
import { useProjectOptions } from './useLookups';

type ProjectOption = { value: string; label: string };

export function ProjectChatWorkspace({ initialProject, onClose }: {
  initialProject?: ProjectOption;
  onClose: () => void;
}) {
  useLayoutEffect(() => {
    document.documentElement.dataset.projectChat = 'open';
    window.dispatchEvent(new Event('project-chat-visibility'));
    return () => {
      delete document.documentElement.dataset.projectChat;
      window.dispatchEvent(new Event('project-chat-visibility'));
    };
  }, []);
  const projects = useProjectOptions();
  const [selected, setSelected] = useState(initialProject);
  const [showProjects, setShowProjects] = useState(!initialProject);
  const [query, setQuery] = useState('');
  const options = initialProject && !projects.some((project) => project.value === initialProject.value)
    ? [initialProject, ...projects] : projects;
  const visible = options.filter((project) => project.label.toLowerCase().includes(query.trim().toLowerCase()));

  const closeButton = (
    <button type="button" className="project-chat-close" aria-label="Close project chat" title="Close chat" onClick={onClose}>
      <X size={18} aria-hidden="true" />
    </button>
  );

  return (
    <section className="project-chat-screen" aria-label="Project chat">
      <div className="project-chat-workspace" data-show-projects={showProjects}>
        <aside className="project-chat-sidebar" aria-label="Project conversations">
          <div className="project-chat-sidebar-head">
            <div className="project-chat-sidebar-title"><h3>Projects</h3>{closeButton}</div>
            <div className="input-wrap has-left">
              <span className="input-icon"><Search size={16} aria-hidden="true" /></span>
              <input className="input" type="search" placeholder="Search projects…" aria-label="Search projects"
                value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>
          <div className="project-chat-projects">
            {visible.map((project) => (
              <button key={project.value} type="button" className="project-chat-project"
                aria-current={selected?.value === project.value ? 'true' : undefined}
                onClick={() => { setSelected(project); setShowProjects(false); }}>
                <Avatar name={project.label} size={38} />
                <span>{project.label}</span>
              </button>
            ))}
            {visible.length === 0 && <p className="small muted">{query.trim() ? 'No matching projects.' : 'No projects to show.'}</p>}
          </div>
        </aside>
        <div className="project-chat-conversation">
          {selected ? <ChatPanel key={selected.value} projectId={Number(selected.value)} projectName={selected.label}
            onShowProjects={() => setShowProjects(true)} mobileAction={closeButton} />
            : <div className="project-chat-empty">
              <span className="project-chat-mark"><MessagesSquare size={22} aria-hidden="true" /></span>
              <strong>Select a project</strong>
              <span className="muted">Open a conversation from the project list.</span>
            </div>}
        </div>
      </div>
    </section>
  );
}

export default function ProjectChat() {
  const navigate = useNavigate();
  return <ProjectChatWorkspace onClose={() => navigate('/projects', { replace: true })} />;
}
