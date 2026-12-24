import { ThemeButton } from '../components/Layout.jsx';
import { ChangingScene } from '../components/Scene.jsx';
import { useTour } from '../lib/motion.js';
import { showFor } from '../lib/scenes.js';

const TOUR = ['Football', 'Badminton', 'Cricket', 'Basketball', 'Athletics', 'Volleyball', 'Table tennis'];

/** The frame around the sign-in and registration forms. Behind it, one sport after another is played. */
export function AuthPage({ children }) {
  const sport = useTour(TOUR, showFor);
  return (
    <main className="auth" data-sport={sport}>
      <section className="auth-side">
        <span className="wordmark">KitRoom</span>
        <p className="auth-lead">
          <span>See what is in.</span> <span>Borrow it.</span> <span>Bring it back.</span>
        </p>
        <ChangingScene sport={sport} />
      </section>
      <section className="auth-main">
        <ThemeButton />
        {children}
      </section>
    </main>
  );
}
