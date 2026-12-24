import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Field, FormError, Pegs } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { signIn } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { mutate, isPending, error } = useMutation({
    mutationFn: isRegister ? api.register : api.login,
    onSuccess: signIn,
  });
  const bind = (name) => ({
    name,
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: error?.fields?.[name],
    required: true,
  });

  return (
    <main className="auth">
      <section className="auth-side">
        <span className="wordmark">KitRoom</span>
        <div>
          <p className="auth-lead">See what is on the shelf. Borrow it. Bring it back.</p>
          <Pegs total={16} available={11} />
        </div>
      </section>
      <section className="auth-main">
        <form onSubmit={(e) => { e.preventDefault(); mutate(form); }}>
          <h1>{isRegister ? 'Create an account' : 'Sign in'}</h1>
          <FormError error={error} />
          {isRegister && <Field label="Name" autoComplete="name" {...bind('name')} />}
          <Field label="Email" type="email" autoComplete="email" {...bind('email')} />
          <Field
            label="Password" type="password" hint={isRegister ? 'At least 8 characters' : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'} {...bind('password')}
          />
          <button className="btn btn-primary btn-wide" disabled={isPending}>
            {isRegister ? 'Create account' : 'Sign in'}
          </button>
          <p className="muted">
            {isRegister ? <>Already registered? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
          </p>
        </form>
      </section>
    </main>
  );
}
