import { useMemo } from 'react';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/business';

/** Drop-down options for clients, projects and vendors. They stay empty when the caller may not list them. */
export function useClientOptions() {
  const q = useApi(() => svc.clientList({ is_active: true }), []);
  return useMemo(() => (q.data ?? []).filter((c) => c.is_active).map((c) => ({ value: String(c.id), label: c.client_name })), [q.data]);
}
/**
 * Projects for a drop-down. Admins (project.manage / payment.manage) get every project; anyone else gets the projects they are on
 * (`headOnly`: only the ones they head, which is who may manage tasks).
 */
export function useProjectOptions(headOnly = false) {
  const { canAny } = useAuth();
  const admin = canAny(['project.manage', 'payment.manage']);
  const q = useApi(() => (admin ? svc.projectList({}) : svc.myProjects(headOnly).then((r) => ({ ...r, data: r.data ? r.data.projects.map((a) => ({ id: a.project_id, project_name: a.project_name, is_active: true })) : null }))), [admin, headOnly]);
  return useMemo(() => (q.data ?? []).filter((p) => p.is_active).map((p) => ({ value: String(p.id), label: p.project_name })), [q.data]);
}
export function useVendorOptions() {
  const q = useApi(() => svc.vendorList({}), []);
  return useMemo(() => (q.data ?? []).filter((v) => v.is_active).map((v) => ({ value: String(v.id), label: v.vendor_name })), [q.data]);
}
