import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTheme } from '../lib/theme.js';
import { useLiveUpdates } from '../lib/useLiveUpdates.js';
import { useRail } from '../lib/useRail.js';
import { Icon } from './Icon.jsx';
import { Count } from './ui.jsx';

const LINKS = {
  member: [['/', 'Equipment', 'equipment'], ['/my-loans', 'My loans', 'loans']],
  manager: [['/', 'Desk', 'desk'], ['/inventory', 'Inventory', 'inventory'], ['/people', 'People', 'people'], ['/activity', 'Activity', 'activity']],
  pending: [],
};

export function ThemeButton() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';
  return (
    <button type="button" className="icon-btn" aria-label={isDark ? 'Use light colours' : 'Use dark colours'} onClick={toggle}>
      <Icon name={isDark ? 'sun' : 'moon'} />
    </button>
  );
}

/** A side rail on a computer. On a phone the same parts become a top bar and a tab bar. */
export function Layout() {
  const { user, signOut } = useAuth();
  const notify = useToast();
  const { pathname } = useLocation();
  useLiveUpdates(user.role);
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: api.stats, enabled: user.role === 'manager' });
  const links = LINKS[user.role];
  const { shell, slim, width, toggle, edge } = useRail();

  return (
    <div ref={shell} className="shell" data-slim={slim || undefined} style={width ? { '--rail-width': `${width}px` } : undefined}>
      <header className="rail">
        <div className="rail-head">
          <span className="wordmark">KitRoom</span>
          <button type="button" className="icon-btn rail-toggle" aria-label={slim ? 'Open sidebar' : 'Close sidebar'} title="Ctrl+B" onClick={toggle}>
            <Icon name="sidebar" />
          </button>
        </div>
        {links.length > 0 && (
          // --at tells the highlight which link to sit behind.
          <nav aria-label="Main" style={{ '--at': links.findIndex(([to]) => to === pathname), '--n': links.length }}>
            {links.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end title={slim ? label : undefined}>
                <Icon name={icon} />
                <span className="link-label">{label}</span>
                {to === '/people' && stats?.applicants > 0 && <span className="count count-requested"><Count value={stats.applicants} /></span>}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="rail-foot">
          <span className="who">{user.name}</span>
          <ThemeButton />
          <button type="button" className="icon-btn" aria-label="Sign out" onClick={() => signOut().catch((e) => notify(e.message, true))}>
            <Icon name="exit" />
          </button>
        </div>
        <div className="rail-edge" role="separator" aria-orientation="vertical" aria-label="Sidebar width" tabIndex="0" {...edge} />
      </header>
      <main key={pathname} className="page"><Outlet /></main>
    </div>
  );
}
