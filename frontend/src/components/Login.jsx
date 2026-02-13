import { useState } from 'react';
import ThemeToggle from './ThemeToggle';
import './Login.css';

function Login({ onLogin, onRegister, authError }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const trimmed = username.trim();
    if (!trimmed) {
      setError('Bitte Benutzernamen eingeben.');
      return;
    }
    if (password.length < 8 && mode === 'register') {
      setError('Passwort muss mindestens 8 Zeichen haben.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwörter stimmen nicht überein.');
      return;
    }
    if (mode === 'register') onRegister(trimmed, password);
    else onLogin(trimmed, password);
  };


  return (
    <div className="login-screen">
      <div className="login-theme-row">
        <ThemeToggle />
      </div>
      <div className="login-box">
        <div className="login-header">
          <div className="login-icon">🔒</div>
          <h1>Messenger</h1>
          <p>End-to-End verschlüsselt</p>
        </div>
        <form onSubmit={handleSubmit} className="login-form">
          <input
            type="text"
            placeholder="Benutzername"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={30}
            autoFocus
          />
          <input
            type="password"
            placeholder="Passwort"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
          />
          {mode === 'register' && (
            <input
              type="password"
              placeholder="Passwort bestätigen"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
            />
          )}
          {(error || authError) && <p className="login-error">{error || authError}</p>}
          <button type="submit">{mode === 'login' ? 'Anmelden' : 'Registrieren'}</button>
        </form>
        <p className="login-switch">
          {mode === 'login' ? (
            <>
              Noch kein Konto?{' '}
              <button type="button" className="link-btn" onClick={() => setMode('register')}>
                Registrieren
              </button>
            </>
          ) : (
            <>
              Bereits Konto?{' '}
              <button type="button" className="link-btn" onClick={() => setMode('login')}>
                Anmelden
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export default Login;
