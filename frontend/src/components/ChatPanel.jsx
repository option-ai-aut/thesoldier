import { useState, useEffect, useRef } from 'react';
import * as e2ee from '../crypto/e2ee';
import './ChatPanel.css';

function ChatPanel({ socket, user, chat, connected, privateKey, onBack, onChatData }) {
  const chatId = chat?.roomId;
  const otherUsername = chat?.otherUsername;
  const otherPublicKey = chat?.otherPublicKey;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(null);
  const [decryptError, setDecryptError] = useState(null);
  const messagesEndRef = useRef(null);

  const decryptMessage = async (msg, useKey = otherPublicKey) => {
    if (msg.content != null && msg.content !== undefined) {
      return { ...msg, plainContent: msg.content, legacy: true };
    }
    if (!msg.ciphertext || !msg.iv || !privateKey || !useKey) return null;
    try {
      const plain = await e2ee.decrypt(msg.ciphertext, msg.iv, privateKey, useKey);
      return { ...msg, plainContent: plain, legacy: false };
    } catch (e) {
      return { ...msg, plainContent: null, decryptError: true };
    }
  };

  useEffect(() => {
    if (!socket || !chatId) return;

    socket.emit('join-room', chatId);

    const onRoomJoined = async ({ roomId: joinedRoomId, messages: msgs, otherPublicKey: opk }) => {
      if (joinedRoomId !== chatId || !Array.isArray(msgs)) return;
      const keyToUse = opk || otherPublicKey;
      const decrypted = [];
      for (const m of msgs.filter((x) => x?.id)) {
        const d = await decryptMessage(m, keyToUse);
        if (d) decrypted.push(d);
      }
      setMessages(decrypted);
      if (opk && onChatData) onChatData({ roomId: joinedRoomId, otherPublicKey: opk });
    };
    socket.on('room-joined', onRoomJoined);

    socket.on('message', async (msg) => {
      if (!msg || msg.roomId !== chatId) return;
      const d = await decryptMessage(msg);
      if (d) setMessages((prev) => [...prev, d]);
    });

    socket.on('typing', ({ username }) => {
      setTyping(username);
      setTimeout(() => setTyping(null), 2000);
    });

    return () => {
      socket.off('room-joined', onRoomJoined);
      socket.off('message');
      socket.off('typing');
    };
  }, [socket, chatId, privateKey, otherPublicKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    setMessages([]);
  }, [chatId]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !socket || !chatId || !privateKey || !otherPublicKey) return;
    setDecryptError(null);
    try {
      const { ciphertext, iv } = await e2ee.encrypt(text, privateKey, otherPublicKey);
      socket.emit('message', { roomId: chatId, ciphertext, iv });
      setInput('');
    } catch (err) {
      setDecryptError('Nachricht konnte nicht verschlüsselt werden.');
    }
  };

  const handleKeyDown = () => {
    if (socket && chatId) socket.emit('typing', { roomId: chatId });
  };

  if (!chatId) {
    return (
      <div className="chat-panel empty">
        <div className="empty-state">
          <div className="empty-icon">🔒</div>
          <p>Wähle einen Chat aus oder starte einen neuen</p>
          <p className="hint">Nachrichten sind Ende-zu-Ende verschlüsselt – nur du und der Empfänger können sie lesen.</p>
        </div>
      </div>
    );
  }

  if (!otherPublicKey) {
    return (
      <div className="chat-panel">
        <header className="chat-header">
          <button type="button" className="chat-back-btn" onClick={onBack} aria-label="Zurück">‹</button>
          <div className="chat-header-info">
            <h2>{otherUsername || chatId}</h2>
          </div>
        </header>
        <div className="empty-state" style={{ padding: '2rem' }}>
          <p>Warte auf Schlüssel der Gegenseite…</p>
          <p className="hint">Der andere Nutzer muss online sein und den Chat geöffnet haben.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-panel">
      <header className="chat-header">
        <button type="button" className="chat-back-btn" onClick={onBack} aria-label="Zurück">
          ‹
        </button>
        <div className="chat-header-info">
          <h2>{otherUsername || chatId}</h2>
          <span className={'chat-status ' + (connected ? 'online' : '')}>
            {typing ? typing + ' tippt...' : connected ? 'online' : 'offline'}
          </span>
        </div>
      </header>

      <div className="messages">
        {messages.map((m) => (
          <div
            key={m.id}
            className={'bubble ' + (m.userId === user.id ? 'out' : 'in')}
          >
            <div className="bubble-content">
              {m.plainContent != null ? (
                m.plainContent
              ) : m.decryptError ? (
                <span className="bubble-unreadable" title="Schlüssel nicht verfügbar (z.B. neues Gerät)">
                  <span className="bubble-unreadable-icon">🔐</span>
                  Nachricht nicht lesbar
                </span>
              ) : (
                '…'
              )}
              {m.legacy && (
                <span className="bubble-legacy" title="Vor Aktivierung der Verschlüsselung"> (alt)</span>
              )}
            </div>
            <span className="bubble-time">
              {m.timestamp
                ? new Date(m.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
                : ''}
            </span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {decryptError && <p className="chat-error">{decryptError}</p>}

      <form className="input-bar" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder="Nachricht eingeben…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" disabled={!input.trim()}>
          ➤
        </button>
      </form>
    </div>
  );
}

export default ChatPanel;
