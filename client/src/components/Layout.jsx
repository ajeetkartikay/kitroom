import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLiveUpdates } from '../lib/useLiveUpdates.js';

const LINKS = {
  member: [['/', 'Equipment'], ['/my-loans', 'My loans']],
  manager: [['/', 'Desk'], ['/inventory', 'Inventory']],
};

export function Layout() {
  const { user, signOut } = useAuth();
  const notify = useToast();
  useLiveUpdates();
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-row">
          <span className="wordmark">KitRoom</span>
          <nav aria-label="Main">
            {LINKS[user.role].map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
          </nav>
          <span className="who">{user.name}</span>
          <button type="button" className="btn btn-onbar" onClick={() => signOut().catch((e) => notify(e.message, true))}>
            Sign out
          </button>
        </div>
      </header>
      <main className="wrap"><Outlet /></main>
    </>
  );
}
