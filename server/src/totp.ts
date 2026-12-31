import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function getCurrentTotpStep(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
}

export function generateTotpCode(secretBase32: string, step = getCurrentTotpStep()): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  rawCode: string,
  lastUsedStep = 0,
  nowMs = Date.now()
): { valid: boolean; step: number } {
  const code = rawCode.replace(/\s|-/g, '');
  if (!/^\d{6}$/.test(code) || !secretBase32) {
    return { valid: false, step: 0 };
  }
  const currentStep = getCurrentTotpStep(nowMs);
  for (const delta of [-1, 0, 1]) {
    const candidateStep = currentStep + delta;
    if (candidateStep <= lastUsedStep) continue;
    const expected = generateTotpCode(secretBase32, candidateStep);
    if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(expected))) {
      return { valid: true, step: candidateStep };
    }
  }
  return { valid: false, step: 0 };
}

export function buildOtpAuthUri(username: string, secretBase32: string, issuer = 'Portal Admin'): string {
  const label = encodeURIComponent(`${issuer}:${username}`);
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

function hashRecoveryCode(normalizedCode: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${normalizedCode}`).digest('hex');
}

export function generateRecoveryCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain: string[] = [];
  const hashes: string[] = [];
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j++) {
      raw += alphabet[bytes[j] % alphabet.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    const salt = crypto.randomBytes(8).toString('hex');
    plain.push(formatted);
    hashes.push(`${salt}$${hashRecoveryCode(raw, salt)}`);
  }
  return { plain, hashes };
}

export function verifyAndConsumeRecoveryCode(
  input: string,
  storedHashes: string[]
): { valid: boolean; remaining: string[] } {
  const normalized = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length !== 8) {
    return { valid: false, remaining: storedHashes };
  }
  for (let i = 0; i < storedHashes.length; i++) {
    const [salt, expectedHex] = storedHashes[i].split('$');
    if (!salt || !expectedHex) continue;
    const actualHex = hashRecoveryCode(normalized, salt);
    const a = Buffer.from(actualHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      const remaining = [...storedHashes.slice(0, i), ...storedHashes.slice(i + 1)];
      return { valid: true, remaining };
    }
  }
  return { valid: false, remaining: storedHashes };
}
