import crypto from 'crypto';

export function generatePlayerToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function generateRandomPin() {
  // Cryptographically random 6-digit PIN between 100000 and 999999
  return String(crypto.randomInt(100000, 1000000));
}
