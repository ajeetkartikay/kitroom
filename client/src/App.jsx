import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { ActivityPage } from './pages/ActivityPage.jsx';
import { CataloguePage } from './pages/CataloguePage.jsx';
import { DeskPage } from './pages/DeskPage.jsx';
import { InventoryPage } from './pages/InventoryPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MyLoansPage } from './pages/MyLoansPage.jsx';
import { PendingPage } from './pages/PendingPage.jsx';
import { PeoplePage } from './pages/PeoplePage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';

// Hiding pages by role is for convenience. The API checks the role on every request.
export function App() {
  const { user, isPending, error, retry } = useAuth();
  if (isPending) return <p className="state" role="status">Loading…</p>;
  if (error) {
    return (
      <div className="state" role="alert">
        <p>{error.message}</p>
        <button type="button" className="btn" onClick={() => retry()}>Try again</button>
      </div>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (user.role === 'pending') {
    return <Routes><Route element={<Layout />}><Route path="*" element={<PendingPage />} /></Route></Routes>;
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        {user.role === 'manager' ? (
          <>
            <Route index element={<DeskPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="people" element={<PeoplePage />} />
            <Route path="activity" element={<ActivityPage />} />
          </>
        ) : (
          <>
            <Route index element={<CataloguePage />} />
            <Route path="my-loans" element={<MyLoansPage />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
