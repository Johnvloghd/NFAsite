import { NextResponse } from 'next/server';
import { query, dbConfigured, newId } from '@/lib/db';
import { isAdmin, adminConfigured } from '@/lib/auth';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const base = { dbConfigured: dbConfigured(), adminConfigured: adminConfigured(), isAdmin: await isAdmin() };
  if (!base.dbConfigured) return NextResponse.json({ ...base, error: 'DATABASE_URL não configurada. Configure o banco na Vercel para o site salvar e compartilhar os dados.' });
  try {
    let seasons = await query('SELECT * FROM seasons ORDER BY "createdAt" ASC');
    if (!seasons.length) {
      seasons = await query(
        'INSERT INTO seasons (id, name, edition) VALUES ($1, $2, $3) RETURNING *',
        [newId(), 'Temporada 1', '1ª edição'],
      );
    }
    const url = new URL(req.url);
    const wanted = url.searchParams.get('seasonId');
    const current = seasons.find((s: any) => s.id === wanted) || [...seasons].reverse().find((s: any) => !s.archived) || seasons[seasons.length - 1];
    const [teams, players, matches, news, audit, allTeams, allMatches] = await Promise.all([
      query('SELECT * FROM teams WHERE "seasonId" = $1 ORDER BY name ASC', [current.id]),
      query('SELECT * FROM players WHERE "seasonId" = $1 ORDER BY name ASC', [current.id]),
      query('SELECT * FROM matches WHERE "seasonId" = $1 ORDER BY phase ASC, round ASC, "createdAt" ASC', [current.id]),
      query('SELECT * FROM news ORDER BY "createdAt" DESC LIMIT 100'),
      base.isAdmin ? query('SELECT * FROM audit_logs ORDER BY "createdAt" DESC LIMIT 50') : Promise.resolve([]),
      query('SELECT * FROM teams'),
      query('SELECT * FROM matches'),
    ]);
    const stats = matches.length
      ? await query('SELECT * FROM match_stats WHERE "matchId" = ANY($1::text[])', [matches.map((m: any) => m.id)])
      : [];
    const byMatch = new Map<string, any[]>();
    for (const st of stats) {
      const list = byMatch.get(st.matchId) || [];
      list.push(st);
      byMatch.set(st.matchId, list);
    }
    for (const m of matches) m.stats = byMatch.get(m.id) || [];
    return NextResponse.json({ ...base, seasons, season: current, teams, players, matches, news, audit, allTeams, allMatches });
  } catch (e: any) {
    return NextResponse.json({ ...base, error: `Erro no banco de dados: ${e?.message || 'verifique a DATABASE_URL.'}` }, { status: 500 });
  }
}
