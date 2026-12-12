import { useMemo } from 'react';
import { useApi } from '../core/useApi';
import * as emp from '../services/employees';
import * as accounts from '../services/accounts';
import type { Option } from './Field';

/** Department / designation / branch drop-down options (all employees can read these lists). */
export function useRefs() {
  const dep = useApi(() => emp.departmentList({ is_active: true }), []);
  const des = useApi(() => emp.designationList({ is_active: true }), []);
  const br = useApi(() => accounts.branchList({ is_active: true }), []);
  return useMemo(() => ({
    departments: (dep.data ?? []).map((x): Option => ({ value: String(x.id), label: x.name })),
    designations: (des.data ?? []).map((x): Option => ({ value: String(x.id), label: x.name })),
    branches: (br.data ?? []).map((x): Option => ({ value: String(x.id), label: x.name })),
  }), [dep.data, des.data, br.data]);
}
