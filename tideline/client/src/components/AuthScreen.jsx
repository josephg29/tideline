import React, { useState } from 'react';
import { api } from '../api.js';

export default function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const path = mode === 'login' ? '/login' : '/register';
      const body = mode === 'login' ? { email, password } : { email, password, name };
      const res = await api(path, body);
      onAuthed(res.state);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>🎣 Tide<em>line</em></h1>
        <div className="sub">Cast lines. Hire crew. Play the market.</div>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <input placeholder="Display name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} required />
          )}
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder="Password (6+ characters)" value={password} minLength={6} onChange={(e) => setPassword(e.target.value)} required />
          <div className="err">{err}</div>
          <button className="primary" disabled={busy}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <div className="swap">
          {mode === 'login' ? (
            <>New to the docks? <a onClick={() => { setMode('register'); setErr(''); }}>Create an account</a></>
          ) : (
            <>Already fishing here? <a onClick={() => { setMode('login'); setErr(''); }}>Sign in</a></>
          )}
        </div>
        <div className="footnote">✦ est. 2026 · best enjoyed with a warm beverage · no cookies except the one that logs you in ✦</div>
      </div>
    </div>
  );
}
