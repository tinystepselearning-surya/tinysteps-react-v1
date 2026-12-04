import { Link, useNavigate } from 'react-router-dom';
import TinyStepsBrand from '../../components/common/TinyStepsBrand';
import { performAppLogout } from '../../lib/auth';
import { Button } from '@components/ui/button';
import OwnedSchoolDirectory from './OwnedSchoolDirectory';

export default function OwnedSchoolPortalPage() {
  const navigate = useNavigate();
  const logout = async () => {
    await performAppLogout('user-clicked-logout');
    navigate('/school/login', {replace: true});
  };
  return <main className="ts-app-page min-h-screen px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><TinyStepsBrand subtitle="School Management"/><div className="flex flex-wrap items-center gap-3"><Link to="/school" className="text-sm underline">School partnerships</Link><Button type="button" variant="outline" onClick={() => void logout()}>Logout</Button></div></header>
    <OwnedSchoolDirectory mode="head"/>
  </div></main>;
}
