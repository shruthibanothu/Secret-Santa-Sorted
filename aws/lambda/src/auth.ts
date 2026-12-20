import crypto from 'node:crypto';

export interface SessionClaims {
  exchangeCode: string;
  userId: string;
  isHost: boolean;
  /** Token version hash prefix so rotating/revoking a member token invalidates old sessions */
  tokenVersion: string;
  exp: number; // Unix seconds
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getTokenSecret(): string {
  const secret = process.env.TOKEN_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'TOKEN_SECRET environment variable must be set to a random string of at least 32 characters.'
    );
  }
  return secret;
}

/**
 * Generates a high-entropy one-time participant invite token (returned once to host).
 * Only its SHA-256 hash is persisted in DynamoDB.
 */
export function generateParticipantAccessToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashAccessToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function sign(data: string): string {
  return crypto
    .createHmac('sha256', getTokenSecret())
    .update(data, 'utf8')
    .digest('base64url');
}

export function createSessionToken(
  exchangeCode: string,
  userId: string,
  isHost: boolean,
  accessTokenHash: string
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims: SessionClaims = {
    exchangeCode,
    userId,
    isHost,
    tokenVersion: accessTokenHash.slice(0, 16),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payload = base64UrlEncode(JSON.stringify(claims));
  const unsigned = `${header}.${payload}`;
  const signature = sign(unsigned);
  return `${unsigned}.${signature}`;
}

export function verifySessionToken(token: string): SessionClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const expectedSig = sign(`${headerB64}.${payloadB64}`);

    const actualBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (actualBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

    const claims = JSON.parse(base64UrlDecode(payloadB64)) as SessionClaims;
    if (
      !claims ||
      typeof claims.exchangeCode !== 'string' ||
      typeof claims.userId !== 'string' ||
      typeof claims.isHost !== 'boolean' ||
      typeof claims.tokenVersion !== 'string' ||
      typeof claims.exp !== 'number'
    ) {
      return null;
    }
    if (claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function extractBearerToken(
  headers: Record<string, string | undefined> | undefined
): string | null {
  if (!headers) return null;
  const authHeader = headers.authorization ?? headers.Authorization;
  if (!authHeader) return null;
  const match = /^Bearer\s+([A-Za-z0-9._-]+)$/.exec(authHeader.trim());
  return match ? match[1] : null;
}

/**
 * Verifies the optional bootstrap API secret header required to create a brand-new exchange.
 * Set BOOTSTRAP_SECRET in Lambda env vars if you want to restrict exchange creation.
 */
export function verifyBootstrapSecret(
  headers: Record<string, string | undefined> | undefined
): boolean {
  const configured = process.env.BOOTSTRAP_SECRET;
  if (!configured) return false;
  const provided = headers?.['x-bootstrap-secret'] ?? headers?.['X-Bootstrap-Secret'];
  if (!provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
