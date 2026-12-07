/**
 * Stateless sessions for a single owner account.
 *
 * Credentials come from environment variables (set them in your host's
 * dashboard, never in code). The session cookie is a payload plus an
 * HMAC-SHA256 signature, so it can't be forged or edited. Changing the
 * password invalidates every existing session.
 *
 * Uses only Web Crypto, so it runs in Proxy and in Server Actions.
 */

export const SESSION_COOKIE = "lv_session";
export const REMEMBER_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const SHORT_SECONDS = 12 * 60 * 60; // 12 hours

interface Payload {
  u: string;
  exp: number; // unix seconds
}

export interface AuthConfig {
  username: string;
  password: string;
  secret: string;
}

export function readAuthConfig(): AuthConfig | null {
  const username = process.env.AUTH_USERNAME?.trim();
  const password = process.env.AUTH_PASSWORD;
  if (!username || !password) return null;
  return { username, password, secret: process.env.AUTH_SECRET ?? "" };
}

const enc = new TextEncoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): Uint8Array {
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmacKey(cfg: AuthConfig) {
  // Key depends on the password, so rotating it signs everyone out.
  const material = `linkvault:v1:${cfg.secret}:${cfg.username}:${cfg.password}`;
  return crypto.subtle.importKey("raw", enc.encode(material), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function createSessionToken(cfg: AuthConfig, maxAgeSeconds: number): Promise<string> {
  const payload: Payload = { u: cfg.username, exp: Math.floor(Date.now() / 1000) + maxAgeSeconds };
  const body = toB64Url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(cfg), enc.encode(body)));
  return `${body}.${toB64Url(sig)}`;
}

export async function verifySessionToken(cfg: AuthConfig | null, token: string | undefined): Promise<boolean> {
  if (!cfg || !token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  try {
    // crypto.subtle.verify compares in constant time.
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(cfg), fromB64Url(sig) as BufferSource, enc.encode(body));
    if (!ok) return false;
    const payload = JSON.parse(new TextDecoder().decode(fromB64Url(body))) as Payload;
    return payload.u === cfg.username && payload.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

/** Constant-time string comparison (hash both sides, then compare digests). */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(da);
  const y = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/login")) return "/";
  return next;
}
