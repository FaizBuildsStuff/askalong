import { sql } from "@/lib/db";

const globalForSchema = globalThis as unknown as {
  __askalongSchemaPromiseV5?: Promise<void>;
};

async function createTables() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      password_hash TEXT,
      avatar_url TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'email',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_hash TEXT
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS projects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      guest_id TEXT,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      guest_id TEXT,
      project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL DEFAULT 'New session',
      model TEXT NOT NULL DEFAULT 'Auto',
      research BOOLEAN NOT NULL DEFAULT TRUE,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_token_hash
    ON auth_sessions(token_hash)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_projects_user_id
    ON projects(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_projects_guest_id
    ON projects(guest_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id
    ON chat_sessions(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_chat_sessions_guest_id
    ON chat_sessions(guest_id)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS user_memories (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      guest_id TEXT,
      category TEXT NOT NULL DEFAULT 'fact',
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_user_memories_user_id
    ON user_memories(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_user_memories_guest_id
    ON user_memories(guest_id)
  `;

  await sql`
    ALTER TABLE chat_sessions
    ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free'
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan_status TEXT NOT NULL DEFAULT 'active'
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan_currency TEXT NOT NULL DEFAULT 'USD'
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan_started_at TIMESTAMPTZ
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS prompts_used_lifetime INTEGER NOT NULL DEFAULT 0
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS prompts_used_cycle INTEGER NOT NULL DEFAULT 0
  `;

  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS cycle_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id TEXT UNIQUE NOT NULL,
      tracker TEXT UNIQUE,
      provider TEXT NOT NULL DEFAULT 'safepay',
      plan TEXT NOT NULL DEFAULT 'plus',
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      safepay_ref TEXT,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_payments_user_id
    ON payments(user_id)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS webhook_events (
      event_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'safepay',
      event_type TEXT,
      payload JSONB,
      processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function ensureSchema(): Promise<void> {
  if (!globalForSchema.__askalongSchemaPromiseV5) {
    globalForSchema.__askalongSchemaPromiseV5 = createTables().catch((err) => {
      globalForSchema.__askalongSchemaPromiseV5 = undefined;
      throw err;
    });
  }
  await globalForSchema.__askalongSchemaPromiseV5;
}
