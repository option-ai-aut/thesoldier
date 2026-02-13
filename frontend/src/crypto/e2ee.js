/**
 * End-to-End-Verschlüsselung – Web Crypto API (ECDH + AES-GCM)
 * Nur der Empfänger kann Nachrichten lesen.
 */
const ALG = { name: 'ECDH', namedCurve: 'P-256' };
const AES_ALG = { name: 'AES-GCM', length: 256 };
const IV_LEN = 12;

function b64Encode(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function b64Decode(str) {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

export async function generateKeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );
  return pair;
}

export async function exportPublicKey(publicKey) {
  const raw = await crypto.subtle.exportKey('raw', publicKey);
  return b64Encode(raw);
}

export async function importPublicKey(b64) {
  const raw = b64Decode(b64);
  return crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
}

export async function exportPrivateKey(privateKey) {
  const jwk = await crypto.subtle.exportKey('jwk', privateKey);
  return JSON.stringify(jwk);
}

export async function importPrivateKey(jwkStr) {
  const jwk = JSON.parse(jwkStr);
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );
}

async function deriveSharedKey(myPrivate, theirPublic) {
  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: theirPublic },
    myPrivate,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function encrypt(plaintext, myPrivateKey, theirPublicKeyB64) {
  const theirPublic = await importPublicKey(theirPublicKeyB64);
  const key = await deriveSharedKey(myPrivateKey, theirPublic);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const enc = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    new TextEncoder().encode(plaintext)
  );
  return { ciphertext: b64Encode(enc), iv: b64Encode(iv) };
}

export async function decrypt(ciphertext, iv, myPrivateKey, theirPublicKeyB64) {
  const theirPublic = await importPublicKey(theirPublicKeyB64);
  const key = await deriveSharedKey(myPrivateKey, theirPublic);
  const dec = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64Decode(iv), tagLength: 128 },
    key,
    b64Decode(ciphertext)
  );
  return new TextDecoder().decode(dec);
}

export async function deriveKeyFromPassword(password, salt) {
  const enc = new TextEncoder().encode(password);
  const key = await crypto.subtle.importKey('raw', enc, { name: 'PBKDF2' }, false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt instanceof Uint8Array ? salt : new Uint8Array(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPrivateKey(privateKey, publicKey, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKeyFromPassword(password, salt);
  const jwk = await exportPrivateKey(privateKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const enc = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    new TextEncoder().encode(jwk)
  );
  const publicB64 = await exportPublicKey(publicKey);
  return {
    encrypted: b64Encode(enc),
    iv: b64Encode(iv),
    salt: b64Encode(salt),
    publicKey: publicB64
  };
}

export async function decryptPrivateKey(encrypted, iv, saltB64, password) {
  const salt = typeof saltB64 === 'string' ? b64Decode(saltB64) : saltB64;
  const key = await deriveKeyFromPassword(password, salt);
  const dec = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64Decode(iv), tagLength: 128 },
    key,
    b64Decode(encrypted)
  );
  const jwk = new TextDecoder().decode(dec);
  return importPrivateKey(jwk);
}
