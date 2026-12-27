/** My Account: my profile + my own sign-in security, one page with tabs (/account/profile, /account/security). */
import { ShieldCheck, UserRound } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHead, Tabs } from '../components/ui';
import ProfilePage from './Profile';
import MySecurity from './MySecurity';

type Tab = 'profile' | 'security';

export default function Account() {
  const { tab: raw } = useParams();
  const nav = useNavigate();
  const tab: Tab = raw === 'security' ? 'security' : 'profile';
  return (
    <>
      <PageHead icon={<UserRound />} title="My Account" sub="Only your own details and sign-in." />
      <div className="mb">
        <Tabs value={tab} onChange={(t) => nav(`/account/${t}`, { replace: true })} items={[
          { id: 'profile', label: 'Profile', icon: <UserRound /> },
          { id: 'security', label: 'Security', icon: <ShieldCheck /> },
        ]} />
      </div>
      {tab === 'profile' ? <ProfilePage embedded /> : <MySecurity embedded />}
    </>
  );
}
