import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import ChatPanel from './components/ChatPanel';
import ChatList from './components/ChatList';
import Login from './components/Login';
import * as e2ee from './crypto/e2ee';
import './App.css';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
  || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');

const KEYS_STORAGE = 'messenger_keys';

function loadEncryptedKeys(userId) {
  try {
    const raw = localStorage.getItem(KEYS_STORAGE);
    if (!raw) return null;
    const all = JSON.parse(raw);
    return all[userId] || null;
  } catch {
    return null;
  }
}

function saveEncryptedKeys(userId, data) {
  try {
    const raw = localStorage.getItem(KEYS_STORAGE);
    const all = raw ? JSON.parse(raw) : {};
    all[userId] = data;
    localStorage.setItem(KEYS_STORAGE, JSON.stringify(all));
  } catch (_) {}
}

function App() {
  const [socket, setSocket] = useState(null);
  const [user, setUser] = useState(null);
  const [privateKey, setPrivateKey] = useState(null);
  const [selectedChat, setSelectedChat] = useState(null);
  const [connected, setConnected] = useState(false);
  const [authError, setAuthError] = useState('');

  const connectSocket = useCallback((credentials) => {
    const s = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 10
    });
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
      const { username, password, isRegister } = credentials;
      s.emit(isRegister ? 'register' : 'login', { username, password });
    });

    s.on('auth-error', (err) => {
      setAuthError(err?.error || 'Anmeldung fehlgeschlagen');
      setUser(null);
    });

    s.on('user-ready', async ({ userId, username }) => {
      setAuthError('');
      const { password } = credentials;
      let privKey;

      let stored = loadEncryptedKeys(userId);
      if (stored) {
        try {
          privKey = await e2ee.decryptPrivateKey(stored.encrypted, stored.iv, stored.salt, password);
        } catch (_) {
          setAuthError('Schlüssel konnte nicht entschlüsselt werden. Passwort prüfen.');
          return;
        }
      } else {
        const pair = await e2ee.generateKeyPair();
        privKey = pair.privateKey;
        const enc = await e2ee.encryptPrivateKey(pair.privateKey, pair.publicKey, password);
        saveEncryptedKeys(userId, enc);
        stored = enc;
      }
      if (stored?.publicKey) s.emit('set-public-key', stored.publicKey);

      setPrivateKey(privKey);
      const u = { id: userId, username };
      setUser(u);
      localStorage.setItem('messenger_user', JSON.stringify({ id: userId, username }));
    });

    s.on('disconnect', () => setConnected(false));

    return () => s.disconnect();
  }, []);

  const handleLogin = (username, password) => {
    socket?.disconnect();
    setUser(null);
    setAuthError('');
    connectSocket({ username, password, isRegister: false });
  };

  const handleRegister = (username, password) => {
    socket?.disconnect();
    setUser(null);
    setAuthError('');
    connectSocket({ username, password, isRegister: true });
  };

  useEffect(() => {
    if (!socket || !user?.id) return;
    const handler = (data) => {
      if (data?.roomId && data?.otherPublicKey) {
        setSelectedChat((prev) =>
          prev?.roomId === data.roomId ? { ...prev, otherPublicKey: data.otherPublicKey } : prev
        );
      }
    };
    socket.on('room-joined', handler);
    return () => socket.off('room-joined', handler);
  }, [socket, user?.id]);

  const handleLogout = () => {
    if (socket) socket.disconnect();
    setSocket(null);
    setUser(null);
    setPrivateKey(null);
    setSelectedChat(null);
    setAuthError('');
    localStorage.removeItem('messenger_user');
  };

  // Kein Auto-Login: Passwort wird bei jeder Session benötigt
  const showLogin = !user?.id || !privateKey;

  if (showLogin) {
    return (
      <Login
        onLogin={handleLogin}
        onRegister={handleRegister}
        authError={authError}
      />
    );
  }

  if (!user?.id && connected) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <p className="loading-text">Verbinde…</p>
      </div>
    );
  }

  return (
    <div className="app">
      <div className={'app-layout' + (selectedChat ? ' chat-open' : '')}>
        <ChatList
          user={user}
          socket={socket}
          selectedChat={selectedChat}
          onSelectChat={setSelectedChat}
          connected={connected}
          onLogout={handleLogout}
        />
        <ChatPanel
          socket={socket}
          user={user}
          chat={selectedChat}
          connected={connected}
          privateKey={privateKey}
          onBack={() => setSelectedChat(null)}
          onChatData={(data) =>
            setSelectedChat((prev) =>
              prev?.roomId === data.roomId ? { ...prev, ...data } : prev
            )
          }
        />
      </div>
    </div>
  );
}

export default App;
