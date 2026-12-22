import crypto from 'crypto';
import { Pool, type QueryResultRow } from 'pg';

// SQL direto com node-postgres (pg), sem Prisma e sem download de binários.
// O mesmo schema versionado está em db/schema.sql; a criação abaixo é
// idempotente e roda na primeira consulta de cada instância do servidor.
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  edition TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Montando a temporada',
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  "cupSize" INTEGER NOT NULL DEFAULT 4,
  "thirdPlace" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, edition)
);
CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  "seasonId" TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  short TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#00ff41',
  captain TEXT NOT NULL DEFAULT '',
  "logoUrl" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("seasonId", name),
  UNIQUE ("seasonId", short)
);
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  "seasonId" TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  "teamId" TEXT REFERENCES teams(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  number INTEGER,
  position TEXT NOT NULL DEFAULT '',
  "photoUrl" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("seasonId", "teamId", name)
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  "seasonId" TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  phase TEXT NOT NULL DEFAULT 'LEAGUE',
  stage TEXT NOT NULL DEFAULT 'Liga',
  slot TEXT NOT NULL DEFAULT '',
  round INTEGER NOT NULL DEFAULT 1,
  "homeTeamId" TEXT REFERENCES teams(id) ON DELETE SET NULL,
  "awayTeamId" TEXT REFERENCES teams(id) ON DELETE SET NULL,
  "homeScore" INTEGER,
  "awayScore" INTEGER,
  "homePens" INTEGER,
  "awayPens" INTEGER,
  status TEXT NOT NULL DEFAULT 'Agendado',
  "scheduledAt" TIMESTAMPTZ,
  venue TEXT NOT NULL DEFAULT '',
  "mvpPlayerId" TEXT REFERENCES players(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS matches_season_phase_round_idx ON matches ("seasonId", phase, round);
CREATE TABLE IF NOT EXISTS match_stats (
  id TEXT PRIMARY KEY,
  "matchId" TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  "playerId" TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  "teamId" TEXT REFERENCES teams(id) ON DELETE SET NULL,
  goals INTEGER NOT NULL DEFAULT 0,
  assists INTEGER NOT NULL DEFAULT 0,
  UNIQUE ("matchId", "playerId")
);
CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  "seasonId" TEXT REFERENCES seasons(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Comunicado',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export const dbConfigured = () => !!process.env.DATABASE_URL;
export const newId = () => crypto.randomUUID();

const g = globalThis as unknown as { nfaPool?: Pool; nfaSchemaReady?: Promise<void> };

function pool(): Pool {
  if (!g.nfaPool) {
    const url = process.env.DATABASE_URL || '';
    const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
    g.nfaPool = new Pool({
      connectionString: url,
      // Neon/Supabase/Vercel Postgres exigem SSL; Postgres local, não.
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return g.nfaPool;
}

export function ensureSchema(): Promise<void> {
  if (!g.nfaSchemaReady) {
    g.nfaSchemaReady = pool()
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        g.nfaSchemaReady = undefined;
        throw err;
      });
  }
  return g.nfaSchemaReady;
}

export async function query<T extends QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const result = await pool().query<T>(text, params as any[]);
  return result.rows;
}

export async function one<T extends QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
