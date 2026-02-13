import { useState, useEffect } from 'react';
import ThemeToggle from './ThemeToggle';
import './ChatList.css';

function ChatList({ user, socket, selectedChat, onSelectChat, connected, onLogout }) {
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [chats, setChats] = useState([]);

  useEffect(() => {
    if (!socket) return;

    socket.on('users-online', (list) => {
      setOnlineUsers(list.filter((u) => u.userId !== user.id));
    });

    socket.on('chats', (list) => {
      setChats(list);
    });

    return () => {
      socket.off('users-online');
      socket.off('chats');
    };
  }, [socket, user.id]);

  const handleStartChat = (otherUserId, otherUsername) => {
    socket.emit('start-chat', { otherUserId });
    onSelectChat({ roomId: 'dm_' + [user.id, otherUserId].sort().join('_'), otherUsername });
  };

  const handleOpenChat = (chat) => {
    socket.emit('join-room', chat.roomId);
    onSelectChat({ roomId: chat.roomId, otherUsername: chat.otherUsername });
  };

  return (
    <div className="chat-list">
      <header className="chat-list-header">
        <div className="user-avatar">{user.username[0].toUpperCase()}</div>
        <div className="user-info">
          <span className="user-name">{user.username}</span>
          <span className={'status ' + (connected ? 'online' : 'offline')}>
            {connected ? 'Verbunden' : 'Getrennt'}
          </span>
        </div>
        <div className="chat-list-header-actions">
          <ThemeToggle />
          <button className="logout-btn" onClick={onLogout} title="Abmelden">
            ⏻
          </button>
        </div>
      </header>
      <div className="search-bar">
        <span className="search-icon">🔍</span>
        <input type="text" placeholder="Suchen oder neuen Chat starten" />
      </div>
      <div className="contacts">
        {chats.length > 0 && (
          <div className="section-label">Chats</div>
        )}
        {chats.map((c) => (
          <div
            key={c.roomId}
            className={'contact-item' + (selectedChat?.roomId === c.roomId ? ' selected' : '')}
            onClick={() => handleOpenChat(c)}
          >
            <div className="contact-avatar">{c.otherUsername[0]?.toUpperCase() || '?'}</div>
            <div className="contact-details">
              <span className="contact-name">{c.otherUsername}</span>
              <span className="contact-preview">
                {c.lastMessage?.content ? c.lastMessage.content : 'Keine Nachrichten'}
              </span>
            </div>
          </div>
        ))}
        {onlineUsers.length > 0 && (
          <div className="section-label">Online – Chat starten</div>
        )}
        {onlineUsers.map((u) => {
          const roomId = 'dm_' + [user.id, u.userId].sort().join('_');
          const existingChat = chats.find((c) => c.roomId === roomId);
          if (existingChat) return null;

          return (
            <div
              key={u.userId}
              className={'contact-item online' + (selectedChat?.roomId === roomId ? ' selected' : '')}
              onClick={() => handleStartChat(u.userId, u.username)}
            >
              <div className="contact-avatar online-dot">{u.username[0]?.toUpperCase() || '?'}</div>
              <div className="contact-details">
                <span className="contact-name">{u.username}</span>
                <span className="contact-preview">Online – zum Starten klicken</span>
              </div>
            </div>
          );
        })}
        {chats.length === 0 && onlineUsers.length === 0 && connected && (
          <div className="empty-hint">
            <p>Keine Chats vorhanden.</p>
            <p>Öffne einen zweiten Browser-Tab, melde dich mit anderem Namen an – dann erscheint die Person hier unter „Online“.</p>
          </div>
        )}
        {!connected && (
          <div className="empty-hint">
            <p>Verbinde dich, um Chats zu sehen…</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ChatList;
