import { lazy, Suspense } from 'react';
import { useAuth } from '../../core/auth';

/**
 * One "Projects" menu item for everybody, so nobody sees two project lists.
 * People with project.manage / payment.manage get the full admin pages; everyone else gets their own projects.
 */
const Admin = lazy(() => import('./Projects'));
const AdminDetail = lazy(() => import('./ProjectDetail'));
const Mine = lazy(() => import('./MyProjects').then((m) => ({ default: m.MyProjectsList })));
const MineDetail = lazy(() => import('./MyProjects').then((m) => ({ default: m.MyProjectView })));

export function useIsProjectAdmin() { return useAuth().canAny(['project.manage', 'payment.manage']); }
export function ProjectsEntry() { const a = useIsProjectAdmin(); return <Suspense fallback={null}>{a ? <Admin /> : <Mine />}</Suspense>; }
export function ProjectDetailEntry() { const a = useIsProjectAdmin(); return <Suspense fallback={null}>{a ? <AdminDetail /> : <MineDetail />}</Suspense>; }
