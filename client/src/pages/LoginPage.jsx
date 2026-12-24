import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Field, FormError } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { AuthPage } from './AuthPage.jsx';

const DEMO_PASSWORD = 'demo1234';
const DEMO_USERS = [
  ['manager', 'manager@kitroom.test'],
  ['member', 'asha@kitroom.test'],
];

export function LoginPage() {
  const { signIn } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const { mutate, isPending, error } = useMutation({ mutationFn: api.login, onSuccess: signIn });
  // Only true when the server was started with `npm run demo`.
  const { data: health } = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: Infinity });
  const bind = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: error?.fields?.[name],
    required: true,
  });

  return (
    <AuthPage>
      <form onSubmit={(e) => { e.preventDefault(); mutate(form); }}>
        <h1>Sign in</h1>
        <FormError error={error} />
        <Field label="Email" type="email" autoComplete="email" {...bind('email')} />
        <Field label="Password" type="password" autoComplete="current-password" {...bind('password')} />
        <button className="btn btn-primary btn-wide" disabled={isPending} aria-busy={isPending}>Sign in</button>
        {health?.demo && (
          <div className="demo">
            <p>Demo accounts</p>
            {DEMO_USERS.map(([role, email]) => (
              <button key={role} type="button" className="btn" disabled={isPending} onClick={() => mutate({ email, password: DEMO_PASSWORD })}>
                Sign in as {role}
              </button>
            ))}
          </div>
        )}
        <p className="muted">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </AuthPage>
  );
}
