import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './core/auth';
import { Loading } from './components/ui';
import Shell from './layout/Shell';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Organizations from './pages/Organizations';
import OrganizationDetail from './pages/OrganizationDetail';
import Users from './pages/Users';
import Roles from './pages/Roles';
import Support from './pages/Support';
import TicketPage from './pages/TicketPage';
import Locations from './pages/Locations';
import Statutory from './pages/Statutory';
import TaxRules from './pages/TaxRules';
import Backups from './pages/Backups';
import AuditLog from './pages/AuditLog';
import Storage from './pages/Storage';
import AppVersions from './pages/AppVersions';
import PlatformSetup from './pages/PlatformSetup';
import Plans from './pages/Plans';
import CompanyPlans from './pages/CompanyPlans';
import Billing from './pages/Billing';
import Leads from './pages/Leads';
import LegalAndData from './pages/LegalAndData';
import SecuritySettings from './pages/SecuritySettings';
import Account from './pages/Account';
import PlatformHealth from './pages/PlatformHealth';
import Notifications from './pages/Notifications';

export default function App() {
  const { ready, profile } = useAuth();
  if (!ready) return <Loading text="Starting" />;
  if (!profile) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<Shell />}>
        <Route index element={<Overview />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationDetail />} />
        <Route path="plans" element={<Plans />} />
        <Route path="company-plans" element={<CompanyPlans />} />
        <Route path="billing" element={<Billing />} />
        <Route path="leads" element={<Leads />} />
        <Route path="legal-data" element={<LegalAndData />} />
        <Route path="security/:tab?" element={<SecuritySettings />} />
        <Route path="health" element={<PlatformHealth />} />
        <Route path="users" element={<Users />} />
        <Route path="roles" element={<Roles />} />
        <Route path="support" element={<Support />} />
        <Route path="support/:id" element={<TicketPage />} />
        <Route path="locations" element={<Locations />} />
        <Route path="statutory" element={<Statutory />} />
        <Route path="tax-rules" element={<TaxRules />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="backups" element={<Backups />} />
        <Route path="storage" element={<Storage />} />
        <Route path="app-versions" element={<AppVersions />} />
        <Route path="setup" element={<PlatformSetup />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="account/:tab?" element={<Account />} />
        <Route path="profile" element={<Navigate to="/account/profile" replace />} />
        <Route path="my-security" element={<Navigate to="/account/security" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
