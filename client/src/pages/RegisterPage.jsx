import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Field, FormError } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDemo } from '../lib/useDemo.js';
import { AuthPage } from './AuthPage.jsx';

const EMPTY = { as: 'member', name: '', email: '', phone: '', address: '', password: '', rollNumber: '', staffId: '', position: '' };

/** Two steps: your details, then the code we email you. The account is created after the code. */
export function RegisterPage() {
  const [form, setForm] = useState(EMPTY);
  // Kept here and not read from register.data, which is empty while a new code is being sent.
  const [signup, setSignup] = useState(null);
  const register = useMutation({ mutationFn: api.register, onSuccess: setSignup });

  return (
    <AuthPage>
      {!signup ? (
        <DetailsForm form={form} setForm={setForm} register={register} />
      ) : (
        // The key gives a fresh, empty form whenever a new code is sent.
        <CodeForm
          key={signup.signupId} signup={signup} resend={register}
          onResend={() => register.mutate(form)} onBack={() => { register.reset(); setSignup(null); }}
        />
      )}
    </AuthPage>
  );
}

function DetailsForm({ form, setForm, register }) {
  const demo = useDemo();
  const bind = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: register.error?.fields?.[name],
    required: true,
  });
  const isManager = form.as === 'manager';
  return (
    <form onSubmit={(e) => { e.preventDefault(); register.mutate(form); }}>
      <h1>Create an account</h1>
      {demo && <p className="note">This is a shared demo, reset at every start. Please make up the details; no email is sent.</p>}
      <FormError error={register.error} />
      <fieldset className="choice">
        <legend>I want to</legend>
        {[['member', 'Borrow equipment'], ['manager', 'Manage the equipment room']].map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="as" value={value} checked={form.as === value} onChange={() => setForm({ ...form, as: value })} />
            {label}
          </label>
        ))}
      </fieldset>
      {isManager && <p className="note">A current manager has to approve you before you can start.</p>}
      <Field label="Full name" autoComplete="name" {...bind('name')} />
      <Field label="Email" type="email" autoComplete="email" hint="We send a code here to check it is yours" {...bind('email')} />
      {isManager ? (
        <div className="field-row">
          <Field label="Staff or club ID" {...bind('staffId')} />
          <Field label="Position" placeholder="Sports secretary" {...bind('position')} />
        </div>
      ) : (
        <Field label="Roll number" {...bind('rollNumber')} />
      )}
      <Field label="Phone" type="tel" autoComplete="tel" {...bind('phone')} />
      <Field
        label={isManager ? 'Office or room' : 'Hostel and room, or address'} autoComplete="street-address"
        hint={isManager ? 'Members you lend to can see your phone' : 'Only equipment managers can see your phone and address'} {...bind('address')}
      />
      <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" {...bind('password')} />
      <button className="btn btn-primary btn-wide" disabled={register.isPending}>
        {register.isPending ? 'Sending code…' : 'Send code'}
      </button>
      <p className="muted">Already registered? <Link to="/login">Sign in</Link></p>
    </form>
  );
}

function CodeForm({ signup, resend, onResend, onBack }) {
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const verify = useMutation({ mutationFn: api.verify, onSuccess: signIn });
  return (
    <form onSubmit={(e) => { e.preventDefault(); verify.mutate({ signupId: signup.signupId, code }); }}>
      <h1>Check your email</h1>
      {signup.demoCode ? (
        <p className="demo-code">This demo sends no email. Your code is <strong>{signup.demoCode}</strong>.</p>
      ) : (
        <p>We sent a 6-digit code to <strong>{signup.email}</strong>. It works for 15 minutes.</p>
      )}
      <FormError error={verify.error ?? resend.error} />
      <Field
        label="Code" className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength="6" pattern="[0-9]{6}"
        title="The 6 digits from the email" required autoFocus value={code} error={verify.error?.fields?.code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
      />
      <button className="btn btn-primary btn-wide" disabled={verify.isPending}>Create account</button>
      <div className="demo">
        <button type="button" className="btn" onClick={onBack}>Change details</button>
        <button type="button" className="btn" disabled={resend.isPending} onClick={onResend}>Send a new code</button>
      </div>
    </form>
  );
}
