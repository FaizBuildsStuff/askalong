import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export const SESSION_COOKIE = "askalong_session";
export const GUEST_COOKIE = "askalong_guest";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const GUEST_TTL_SECONDS = 60 * 60 * 24 * 365; // 1 year

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  auth_provider: string;
}

export interface WorkspaceOwner {
  user: AuthUser | null;
  userId: string | null;
  guestId: string | null;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export async function getAuthUser(): Promise<AuthUser | null> {
  await ensureSchema();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);
  const rows = await sql`
    SELECT u.id, u.email, u.name, u.avatar_url, u.auth_provider
    FROM auth_sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > NOW()
    LIMIT 1
  `;

  if (rows.length === 0) return null;
  return rows[0] as AuthUser;
}

export async function getWorkspaceOwner(): Promise<WorkspaceOwner> {
  const user = await getAuthUser();
  if (user) {
    return { user, userId: user.id, guestId: null };
  }

  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_COOKIE)?.value ?? null;
  return { user: null, userId: null, guestId };
}

export async function getOrCreateGuestId(): Promise<{
  guestId: string;
  isNew: boolean;
}> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(GUEST_COOKIE)?.value;
  if (existing) {
    return { guestId: existing, isNew: false };
  }
  return { guestId: randomUUID(), isNew: true };
}

export async function createAuthSession(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  await ensureSchema();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await sql`
    INSERT INTO auth_sessions (user_id, token_hash, expires_at)
    VALUES (${userId}, ${tokenHash}, ${expiresAt.toISOString()})
  `;

  return { token, expiresAt };
}

export async function deleteAuthSession(token: string): Promise<void> {
  await ensureSchema();
  const tokenHash = hashToken(token);
  await sql`
    DELETE FROM auth_sessions
    WHERE token_hash = ${tokenHash}
  `;
}

export async function mergeGuestWorkspaceToUser(
  guestId: string,
  userId: string
): Promise<void> {
  await ensureSchema();
  await sql`
    UPDATE projects
    SET user_id = ${userId}, guest_id = NULL, updated_at = NOW()
    WHERE guest_id = ${guestId} AND user_id IS NULL
  `;
  await sql`
    UPDATE chat_sessions
    SET user_id = ${userId}, guest_id = NULL, updated_at = NOW()
    WHERE guest_id = ${guestId} AND user_id IS NULL
  `;
  await sql`
    UPDATE user_memories
    SET user_id = ${userId}, guest_id = NULL, updated_at = NOW()
    WHERE guest_id = ${guestId} AND user_id IS NULL
  `;
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date
): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

export function setGuestCookie(response: NextResponse, guestId: string): void {
  response.cookies.set(GUEST_COOKIE, guestId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: GUEST_TTL_SECONDS,
  });
}
