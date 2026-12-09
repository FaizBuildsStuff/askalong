import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  GUEST_COOKIE,
  createAuthSession,
  hashPassword,
  mergeGuestWorkspaceToUser,
  setSessionCookie,
  verifyPassword,
  type AuthUser,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UserRow extends AuthUser {
  password_hash: string | null;
}

export async function POST(request: Request) {
  try {
    await ensureSchema();

    const body = (await request.json()) as {
      email?: string;
      password?: string;
      name?: string;
    };

    const rawEmail =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const existingRows = await sql`
      SELECT id, email, name, avatar_url, auth_provider, password_hash
      FROM users
      WHERE email = ${rawEmail}
      LIMIT 1
    `;

    let user: AuthUser;

    if (existingRows.length === 0) {
      // New user: require name and password
      if (!password && !name) {
        return NextResponse.json({ needsSignup: true });
      }

      if (!name) {
        return NextResponse.json(
          { error: "Please enter your name." },
          { status: 400 }
        );
      }

      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }

      const passwordHash = hashPassword(password);
      const inserted = await sql`
        INSERT INTO users (email, name, password_hash, auth_provider)
        VALUES (${rawEmail}, ${name.slice(0, 80)}, ${passwordHash}, 'email')
        RETURNING id, email, name, avatar_url, auth_provider
      `;

      user = inserted[0] as AuthUser;
    } else {
      const existing = existingRows[0] as UserRow;

      if (existing.password_hash) {
        if (!password) {
          return NextResponse.json({ needsPassword: true });
        }

        if (!verifyPassword(password, existing.password_hash)) {
          return NextResponse.json(
            { error: "Incorrect password. Please try again." },
            { status: 401 }
          );
        }
      }

      user = {
        id: existing.id,
        email: existing.email,
        name: existing.name,
        avatar_url: existing.avatar_url,
        auth_provider: existing.auth_provider,
      };
    }

    const cookieStore = await cookies();
    const guestId = cookieStore.get(GUEST_COOKIE)?.value;
    if (guestId) {
      await mergeGuestWorkspaceToUser(guestId, user.id);
    }

    const { token, expiresAt } = await createAuthSession(user.id);
    const response = NextResponse.json({ user });
    setSessionCookie(response, token, expiresAt);

    return response;
  } catch (error) {
    console.error("POST /api/auth/email error:", error);
    return NextResponse.json(
      { error: "Unable to sign in. Please try again." },
      { status: 500 }
    );
  }
}
