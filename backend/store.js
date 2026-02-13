/**
 * Sichere Datenspeicherung – Passwort-Hashing, nur verschlüsselte Nachrichten
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import argon2 from 'argon2';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const USERS_FILE = join(DATA_DIR, 'users.json');
const ROOMS_FILE = join(DATA_DIR, 'rooms.json');

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function loadJSON(path, defaultVal) {
  ensureDir();
  try {
    const data = readFileSync(path, 'utf8');
    return JSON.parse(data);
  } catch {
    return defaultVal;
  }
}

function saveJSON(path, data) {
  ensureDir();
  writeFileSync(path, JSON.stringify(data, null, 2), 'utf8');
}

// username (normalisiert) -> { userId, username, passwordHash, publicKey }
let users = loadJSON(USERS_FILE, {});

// roomId -> { participants, participantNames, messages (nur ciphertext!), lastMessage, lastActivity }
let rooms = loadJSON(ROOMS_FILE, {});

export async function registerUser(username, password) {
  const key = String(username).trim().toLowerCase();
  if (!key || !password) return { error: 'Ungültige Eingabe' };
  if (password.length < 8) return { error: 'Mindestens 8 Zeichen für das Passwort' };
  const existing = users[key];
  if (existing?.passwordHash) return { error: 'Benutzername vergeben' };

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const userId = existing?.userId || 'user_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  users[key] = {
    userId,
    username: String(username).trim(),
    passwordHash,
    publicKey: null
  };
  saveJSON(USERS_FILE, users);
  return { userId, username: users[key].username };
}

export async function verifyUser(username, password) {
  const key = String(username).trim().toLowerCase();
  const user = users[key];
  if (!user) return { error: 'Ungültige Anmeldedaten' };
  if (!user.passwordHash) return { error: 'Konto existiert ohne Passwort. Bitte „Registrieren“ nutzen und Passwort setzen.' };

  const ok = await argon2.verify(user.passwordHash, password);
  if (!ok) return { error: 'Ungültige Anmeldedaten' };
  return { userId: user.userId, username: user.username };
}

export function getOrCreateUserId(username) {
  const key = String(username).trim().toLowerCase();
  return users[key]?.userId;
}

export function setPublicKey(userId, publicKey) {
  for (const u of Object.values(users)) {
    if (u.userId === userId) {
      u.publicKey = publicKey;
      saveJSON(USERS_FILE, users);
      return;
    }
  }
}

export function getPublicKey(userId) {
  for (const u of Object.values(users)) {
    if (u.userId === userId) return u.publicKey;
  }
  return null;
}

export function getUserId(username) {
  const key = String(username).trim().toLowerCase();
  return users[key]?.userId;
}

export function getRooms() {
  return rooms;
}

export function getRoom(roomId) {
  return rooms[roomId];
}

export function saveRoom(roomId, room) {
  rooms[roomId] = room;
  saveJSON(ROOMS_FILE, rooms);
}
