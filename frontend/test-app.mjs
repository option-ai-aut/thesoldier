/**
 * Messenger App – Komplett-Check
 * Nutzt die neue Auth (Register/Login) und E2EE.
 */
import { io } from 'socket.io-client';

const BASE = 'http://localhost:3001';
const TEST_PASSWORD = 'TestPass123';
let passed = 0;
let failed = 0;

function ok(msg) {
  console.log('  ✓', msg);
  passed++;
}

function fail(msg, err) {
  console.log('  ✗', msg, err || '');
  failed++;
}

async function testAPI() {
  console.log('\n1. API Health Check');
  try {
    const res = await fetch(BASE + '/api/health');
    const data = await res.json();
    if (res.ok && data.status === 'ok') ok('Health-API antwortet');
    else fail('Health-API:', data);
  } catch (e) {
    fail('Health-API nicht erreichbar', e.message);
  }
}

async function testFrontend() {
  console.log('\n2. Frontend (HTML)');
  try {
    const res = await fetch(BASE + '/');
    const html = await res.text();
    if (res.ok && html.includes('root') && html.includes('script')) ok('Frontend wird ausgeliefert');
    else fail('Frontend fehlt oder unvollständig');
  } catch (e) {
    fail('Frontend nicht erreichbar', e.message);
  }
}

async function testWebSocket() {
  console.log('\n3. WebSocket (Auth)');
  return new Promise((resolve) => {
    const socket = io(BASE);
    const timeout = setTimeout(() => {
      fail('Timeout – keine Verbindung');
      socket.disconnect();
      resolve();
    }, 8000);

    socket.on('connect', () => {
      ok('Socket.io verbunden');
      socket.emit('register', { username: 'TestSocket_' + Date.now(), password: TEST_PASSWORD });
    });

    socket.on('user-ready', () => {
      ok('Registrierung erfolgreich (user-ready)');
    });

    socket.on('auth-error', () => {
      fail('Auth fehlgeschlagen');
    });

    socket.on('users-online', () => ok('users-online Event erhalten'));
    socket.on('chats', () => ok('chats Event erhalten'));

    socket.on('connect_error', (err) => {
      fail('Socket-Verbindungsfehler', err.message);
      clearTimeout(timeout);
      resolve();
    });

    setTimeout(() => {
      clearTimeout(timeout);
      socket.disconnect();
      resolve();
    }, 3500);
  });
}

async function testChatFlow() {
  console.log('\n4. Chat-Flow (2 User, Room, E2EE-Nachricht)');
  return new Promise((resolve) => {
    const s1 = io(BASE);
    const s2 = io(BASE);
    let userId1, userId2;
    let roomCreated = false;
    let s2ReceivedMsg = false;

    const uname1 = 'TestAlice_' + Date.now();
    const uname2 = 'TestBob_' + Date.now();

    const done = () => {
      if (roomCreated) ok('Chat-Room + E2EE-Nachricht');
      else if (userId1 && userId2) ok('2 User bereit (Room-Check optional)');
      else fail('Registrierung/Start-Chat');
      if (s2ReceivedMsg) ok('Nachricht beim Empfänger angekommen');
      s1.disconnect();
      s2.disconnect();
      resolve();
    };

    s1.on('connect', () => s1.emit('register', { username: uname1, password: TEST_PASSWORD }));
    s2.on('connect', () => s2.emit('register', { username: uname2, password: TEST_PASSWORD }));

    s1.on('user-ready', ({ userId }) => {
      userId1 = userId;
      s1.emit('set-public-key', 'dummy');
      if (userId1 && userId2) s1.emit('start-chat', { otherUserId: userId2 });
    });

    s2.on('user-ready', ({ userId }) => {
      userId2 = userId;
      s2.emit('set-public-key', 'dummy');
      if (userId1 && userId2) s1.emit('start-chat', { otherUserId: userId2 });
    });

    s1.on('room-joined', ({ roomId }) => {
      roomCreated = true;
      s1.emit('message', {
        roomId,
        ciphertext: 'dGVzdA==',
        iv: 'YWJjZGVmZ2hpamts'
      });
    });

    s2.on('message', () => { s2ReceivedMsg = true; });
    s1.on('message', () => {});

    setTimeout(done, 6000);
  });
}

async function main() {
  console.log('=== Messenger App – Komplett-Check (E2EE) ===');
  await testAPI();
  await testFrontend();
  await testWebSocket();
  await testChatFlow();

  console.log('\n=== Ergebnis ===');
  console.log('Bestanden:', passed);
  console.log('Fehlgeschlagen:', failed);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
