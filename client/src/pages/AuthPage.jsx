import { Court } from '../components/Court.jsx';

/** The frame around the sign-in and registration forms. */
export function AuthPage({ children }) {
  return (
    <main className="auth">
      <section className="auth-side">
        <Court sport="Football" className="court-hero">
          {/* Eleven units on the pitch. Three go out on loan and come back. */}
          {Array.from({ length: 11 }, (_, i) => <span key={i} className={`unit unit-${i}`} aria-hidden="true" />)}
        </Court>
        <span className="wordmark">KitRoom</span>
        <p className="auth-lead">
          <span>See what is in.</span> <span>Borrow it.</span> <span>Bring it back.</span>
        </p>
      </section>
      <section className="auth-main">{children}</section>
    </main>
  );
}
