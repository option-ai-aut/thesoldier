import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import * as store from './store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);

// Wichtig bei Cloudflare Tunnel / Reverse Proxy – sonst: express-rate-limit ValidationError
app.set('trust proxy', 1);

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ALLOWED_ORIGINS_STR = process.env.ALLOWED_ORIGINS || (IS_PRODUCTION ? '' : 'http://localhost:5173');
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_STR.split(',').map((o) => o.trim()).filter(Boolean);
const corsOptions = {
  origin: ALLOWED_ORIGINS.length
    ? (origin, cb) => (ALLOWED_ORIGINS.includes(origin) ? cb(null, true) : cb(null, false))
    : true,
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '16kb' }));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Zu viele Anfragen, bitte später erneut versuchen.' }
  })
);

const PORT = process.env.PORT || 3001;

const socketToUser = new Map();
const onlineUsers = new Map();
const rooms = new Map(Object.entries(store.getRooms()));

function getRoomId(userId1, userId2) {
  return 'dm_' + [userId1, userId2].sort().join('_');
}

function broadcastOnlineUsers() {
  const list = Array.from(onlineUsers.entries()).map(([id, data]) => ({
    userId: id,
    username: data.username
  }));
  io.emit('users-online', list);
}

function getDisplayName(room, otherId) {
  if (room.participantNames?.[otherId]) return room.participantNames[otherId];
  if (onlineUsers.get(otherId)?.username) return onlineUsers.get(otherId).username;
  const lastMsgFromOther = room.messages?.find((m) => m.userId === otherId);
  if (lastMsgFromOther?.username) return lastMsgFromOther.username;
  return otherId;
}

function getChatsForUser(userId) {
  const chats = [];
  for (const [roomId, room] of rooms.entries()) {
    if (!room.participants.includes(userId)) continue;
    const otherId = room.participants.find((p) => p !== userId);
    const otherUsername = getDisplayName(room, otherId);
    chats.push({
      roomId,
      otherUserId: otherId,
      otherUsername,
      lastMessage: room.lastMessage ? { content: '🔒 Nachricht', timestamp: room.lastMessage.timestamp } : null,
      lastActivity: room.lastActivity
    });
  }
  chats.sort((a, b) => new Date(b.lastActivity || 0) - new Date(a.lastActivity || 0));
  return chats;
}

function requireAuth(socket, cb) {
  const me = socketToUser.get(socket.id);
  if (!me?.userId) {
    socket.emit('auth-error', { message: 'Nicht angemeldet' });
    return;
  }
  cb(me);
}

const io = new Server(httpServer, {
  cors: { origin: ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : true },
  pingTimeout: 60000,
  pingInterval: 25000
});

io.on('connection', (socket) => {

  socket.on('register', async ({ username, password }) => {
    if (socketToUser.get(socket.id)) return;
    const result = await store.registerUser(username, password);
    if (result.error) {
      socket.emit('auth-error', result);
      return;
    }
    const { userId, username: uname } = result;
    socketToUser.set(socket.id, { userId, username: uname });
    socket.userId = userId;
    socket.username = uname;
    onlineUsers.set(userId, { socketId: socket.id, username: uname });
    socket.join(`user_${userId}`);
    broadcastOnlineUsers();
    socket.emit('user-ready', { userId, username: uname });
    socket.emit('chats', getChatsForUser(userId));
  });

  socket.on('login', async ({ username, password }) => {
    if (socketToUser.get(socket.id)) return;
    const result = await store.verifyUser(username, password);
    if (result.error) {
      socket.emit('auth-error', result);
      return;
    }
    const { userId, username: uname } = result;
    socketToUser.set(socket.id, { userId, username: uname });
    socket.userId = userId;
    socket.username = uname;
    onlineUsers.set(userId, { socketId: socket.id, username: uname });
    socket.join(`user_${userId}`);
    broadcastOnlineUsers();
    socket.emit('user-ready', { userId, username: uname });
    socket.emit('chats', getChatsForUser(userId));
  });

  socket.on('set-public-key', (publicKey) => {
    requireAuth(socket, (me) => {
      if (publicKey && typeof publicKey === 'string') {
        store.setPublicKey(me.userId, publicKey);
      }
    });
  });

  socket.on('start-chat', ({ otherUserId }) => {
    requireAuth(socket, (me) => {
      if (!otherUserId || otherUserId === me.userId) return;

      const roomId = getRoomId(me.userId, otherUserId);
      if (!rooms.has(roomId)) {
        const room = {
          participants: [me.userId, otherUserId],
          participantNames: { [me.userId]: me.username },
          messages: [],
          lastMessage: null,
          lastActivity: new Date().toISOString()
        };
        rooms.set(roomId, room);
        store.saveRoom(roomId, room);
      }

      socket.join(roomId);
      const room = rooms.get(roomId);
      const otherUsername = onlineUsers.get(otherUserId)?.username;
      if (otherUsername) {
        room.participantNames = room.participantNames || {};
        room.participantNames[otherUserId] = otherUsername;
      }
      const otherPublicKey = store.getPublicKey(otherUserId);
      socket.emit('room-joined', {
        roomId,
        otherUserId,
        otherUsername: getDisplayName(room, otherUserId),
        otherPublicKey,
        messages: room.messages
      });
      socket.emit('chats', getChatsForUser(me.userId));
    });
  });

  socket.on('join-room', (roomId) => {
    requireAuth(socket, (me) => {
      const room = rooms.get(roomId);
      if (!room || !room.participants.includes(me.userId)) return;

      socket.join(roomId);
      const otherId = room.participants.find((p) => p !== me.userId);
      const otherPublicKey = store.getPublicKey(otherId);
      socket.emit('room-joined', {
        roomId,
        otherUserId: otherId,
        otherUsername: getDisplayName(room, otherId),
        otherPublicKey,
        messages: room.messages
      });
    });
  });

  socket.on('message', ({ roomId, ciphertext, iv }) => {
    requireAuth(socket, (user) => {
      if (!ciphertext || !iv) return;

      const room = rooms.get(roomId);
      if (!room || !room.participants.includes(user.userId)) return;

      const msg = {
        id: Date.now().toString(),
        roomId,
        userId: user.userId,
        username: user.username,
        ciphertext,
        iv,
        timestamp: new Date().toISOString()
      };

      room.messages.push(msg);
      room.lastMessage = { content: null, timestamp: msg.timestamp };
      room.lastActivity = msg.timestamp;
      room.participantNames = room.participantNames || {};
      room.participantNames[user.userId] = user.username;
      store.saveRoom(roomId, room);

      room.participants.forEach((pid) => io.to(`user_${pid}`).emit('message', msg));
      io.to(`user_${room.participants[0]}`).emit('chats', getChatsForUser(room.participants[0]));
      io.to(`user_${room.participants[1]}`).emit('chats', getChatsForUser(room.participants[1]));
    });
  });

  socket.on('typing', ({ roomId }) => {
    const user = socketToUser.get(socket.id);
    if (user) socket.to(roomId).emit('typing', { username: user.username });
  });

  socket.on('disconnect', () => {
    const u = socketToUser.get(socket.id);
    if (u) {
      onlineUsers.delete(u.userId);
      broadcastOnlineUsers();
    }
    socketToUser.delete(socket.id);
  });
});

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', message: 'Backend läuft' });
});

if (IS_PRODUCTION) {
  app.use(express.static(join(__dirname, 'public')));
  app.get('*', (_, res) => {
    res.sendFile(join(__dirname, 'public', 'index.html'));
  });
}

const host = process.env.PORT ? '0.0.0.0' : undefined;
httpServer.listen(PORT, host, () => {
  console.log('\n🚀 Messenger Backend läuft auf http://localhost:' + PORT + '\n');
});
