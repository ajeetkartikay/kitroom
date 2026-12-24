import { useAuth } from '../context/AuthContext.jsx';

/** For someone whose manager application is not answered yet. It changes by itself when it is. */
export function PendingPage() {
  const { user } = useAuth();
  return (
    <div className="state">
      <h1>Waiting for approval</h1>
      <p>You asked to manage the equipment room as {user.position}, ID {user.staffId}.</p>
      <p>A current manager will answer. This page opens the desk as soon as they approve.</p>
    </div>
  );
}
