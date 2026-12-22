import { NextResponse } from 'next/server';
import { query, one, dbConfigured, newId } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { computeStandings, roundRobin, cupWinner, cupLoser, CUP_NEXT } from '@/lib/logic';
export const dynamic = 'force-dynamic';

const s = (v: any) => String(v ?? '').trim();
const n = (v: any) => (v === '' || v == null ? null : Number(v));
async function audit(action: string, detail = '') {
  try { await query('INSERT INTO audit_logs (id, action, detail) VALUES ($1, $2, $3)', [newId(), action, detail]); } catch {}
}

async function propagateCup(seasonId: string) {
  const cup = await query('SELECT * FROM matches WHERE "seasonId" = $1 AND phase = $2', [seasonId, 'CUP']);
  const bySlot = new Map(cup.map((m: any) => [m.slot, m]));
  for (const m of cup) {
    const w = cupWinner(m as any), l = cupLoser(m as any);
    const next = CUP_NEXT[m.slot];
    if (next && bySlot.has(next.slot)) {
      const target = bySlot.get(next.slot)!;
      const field = next.side === 'home' ? 'homeTeamId' : 'awayTeamId';
      if (target[field] !== w) await query(`UPDATE matches SET "${field}" = $1 WHERE id = $2`, [w, target.id]);
    }
    if ((m.slot === 'SF1' || m.slot === 'SF2') && bySlot.has('TP')) {
      const tp = bySlot.get('TP')!;
      const field = m.slot === 'SF1' ? 'homeTeamId' : 'awayTeamId';
      if (tp[field] !== l) await query(`UPDATE matches SET "${field}" = $1 WHERE id = $2`, [l, tp.id]);
    }
  }
}

export async function POST(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ error: 'DATABASE_URL não configurada.' }, { status: 503 });
  if (!(await isAdmin())) return NextResponse.json({ error: 'Apenas o administrador pode alterar a competição.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  try {
    switch (b.action) {
      case 'createSeason': {
        if (!s(b.name) || !s(b.edition)) throw new Error('Informe nome e edição da temporada.');
        const season = await one(
          'INSERT INTO seasons (id, name, edition, status) VALUES ($1, $2, $3, $4) RETURNING *',
          [newId(), s(b.name), s(b.edition), s(b.status) || 'Montando a temporada'],
        );
        await audit('Temporada criada', `${season.name} · ${season.edition}`);
        return NextResponse.json({ ok: true, seasonId: season.id });
      }
      case 'updateSeason': {
        const season = await one(
          'UPDATE seasons SET name = $1, edition = $2, status = $3, archived = $4 WHERE id = $5 RETURNING *',
          [s(b.name), s(b.edition), s(b.status), !!b.archived, b.id],
        );
        if (!season) throw new Error('Temporada não encontrada.');
        await audit(b.archived ? 'Temporada arquivada' : 'Temporada editada', season.name);
        return NextResponse.json({ ok: true });
      }
      case 'deleteSeason':
        await query('DELETE FROM seasons WHERE id = $1', [b.id]); await audit('Temporada excluída', s(b.id)); break;
      case 'saveTeam': {
        if (!s(b.name) || !s(b.short)) throw new Error('Informe nome e sigla do time.');
        const vals = [b.seasonId, s(b.name), s(b.short).toUpperCase().slice(0, 5), s(b.color) || '#00ff41', s(b.captain), s(b.logoUrl)];
        if (b.id) await query('UPDATE teams SET "seasonId" = $1, name = $2, short = $3, color = $4, captain = $5, "logoUrl" = $6 WHERE id = $7', [...vals, b.id]);
        else await query('INSERT INTO teams (id, "seasonId", name, short, color, captain, "logoUrl") VALUES ($1, $2, $3, $4, $5, $6, $7)', [newId(), ...vals]);
        await audit('Time salvo', vals[1]); break;
      }
      case 'deleteTeam': await query('DELETE FROM teams WHERE id = $1', [b.id]); await audit('Time excluído'); break;
      case 'savePlayer': {
        if (!s(b.name)) throw new Error('Informe o nome do jogador.');
        const vals = [b.seasonId, b.teamId || null, s(b.name), n(b.number), s(b.position), s(b.photoUrl)];
        if (b.id) await query('UPDATE players SET "seasonId" = $1, "teamId" = $2, name = $3, number = $4, position = $5, "photoUrl" = $6 WHERE id = $7', [...vals, b.id]);
        else await query('INSERT INTO players (id, "seasonId", "teamId", name, number, position, "photoUrl") VALUES ($1, $2, $3, $4, $5, $6, $7)', [newId(), ...vals]);
        await audit('Jogador salvo', vals[2]); break;
      }
      case 'deletePlayer': await query('DELETE FROM players WHERE id = $1', [b.id]); await audit('Jogador excluído'); break;
      case 'generateLeague': {
        const teams = await query('SELECT * FROM teams WHERE "seasonId" = $1', [b.seasonId]);
        if (teams.length < 2) throw new Error('Cadastre pelo menos 2 times antes de gerar a liga.');
        const games = roundRobin(teams.map((t: any) => t.id), !!b.homeAndAway);
        await query('DELETE FROM matches WHERE "seasonId" = $1 AND phase = $2', [b.seasonId, 'LEAGUE']);
        for (const g of games) {
          await query(
            'INSERT INTO matches (id, "seasonId", phase, stage, round, "homeTeamId", "awayTeamId") VALUES ($1, $2, $3, $4, $5, $6, $7)',
            [newId(), b.seasonId, 'LEAGUE', 'Liga', g.round, g.home, g.away],
          );
        }
        await query('UPDATE seasons SET status = $1 WHERE id = $2', ['Liga em andamento', b.seasonId]);
        await audit('Liga gerada', `${games.length} jogos (${b.homeAndAway ? 'ida e volta' : 'só ida'})`); break;
      }
      case 'createMatch': {
        if (!b.homeTeamId || !b.awayTeamId || b.homeTeamId === b.awayTeamId) throw new Error('Escolha dois times diferentes.');
        await query(
          'INSERT INTO matches (id, "seasonId", phase, stage, round, "homeTeamId", "awayTeamId", "scheduledAt", venue) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
          [newId(), b.seasonId, 'LEAGUE', 'Liga', Number(b.round) || 1, b.homeTeamId, b.awayTeamId, b.scheduledAt ? new Date(b.scheduledAt) : null, s(b.venue)],
        );
        await audit('Jogo criado'); break;
      }
      case 'updateMatch': {
        const existing = await one('SELECT * FROM matches WHERE id = $1', [b.id]);
        if (!existing) throw new Error('Jogo não encontrado.');
        const m = await one(
          `UPDATE matches SET "homeScore" = $1, "awayScore" = $2, "homePens" = $3, "awayPens" = $4,
             status = $5, "scheduledAt" = $6, venue = $7, round = $8, "mvpPlayerId" = $9,
             "homeTeamId" = $10, "awayTeamId" = $11
           WHERE id = $12 RETURNING *`,
          [
            n(b.homeScore), n(b.awayScore), n(b.homePens), n(b.awayPens),
            s(b.status) || 'Agendado', b.scheduledAt ? new Date(b.scheduledAt) : null,
            s(b.venue), Number(b.round) || 1, b.mvpPlayerId || null,
            b.homeTeamId !== undefined ? b.homeTeamId || null : existing.homeTeamId,
            b.awayTeamId !== undefined ? b.awayTeamId || null : existing.awayTeamId,
            b.id,
          ],
        );
        if (m.phase === 'CUP') await propagateCup(m.seasonId);
        await audit('Jogo atualizado', `${m.stage} · ${m.homeScore ?? '-'} x ${m.awayScore ?? '-'}`); break;
      }
      case 'deleteMatch': await query('DELETE FROM matches WHERE id = $1', [b.id]); await audit('Jogo excluído'); break;
      case 'saveStat': {
        const player = await one('SELECT * FROM players WHERE id = $1', [b.playerId]);
        if (!player) throw new Error('Jogador não encontrado.');
        await query(
          `INSERT INTO match_stats (id, "matchId", "playerId", "teamId", goals, assists)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT ("matchId", "playerId")
           DO UPDATE SET goals = EXCLUDED.goals, assists = EXCLUDED.assists, "teamId" = EXCLUDED."teamId"`,
          [newId(), b.matchId, b.playerId, player.teamId, Number(b.goals) || 0, Number(b.assists) || 0],
        );
        await audit('Súmula atualizada', player.name); break;
      }
      case 'deleteStat': await query('DELETE FROM match_stats WHERE id = $1', [b.id]); break;
      case 'generateCup': {
        const size = Number(b.cupSize) === 8 ? 8 : 4;
        const [teams, matches] = await Promise.all([
          query('SELECT * FROM teams WHERE "seasonId" = $1', [b.seasonId]),
          query('SELECT * FROM matches WHERE "seasonId" = $1', [b.seasonId]),
        ]);
        const table = computeStandings(teams as any, matches as any);
        if (table.length < size) throw new Error(`A copa de ${size} precisa de pelo menos ${size} times na liga.`);
        const q = table.slice(0, size);
        await query('DELETE FROM matches WHERE "seasonId" = $1 AND phase = $2', [b.seasonId, 'CUP']);
        const rows: any[] = [];
        if (size === 8) {
          const pairs: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
          pairs.forEach((p, i) => rows.push({ stage: 'Quartas de final', slot: `QF${i + 1}`, round: 1, homeTeamId: q[p[0]].id, awayTeamId: q[p[1]].id }));
          rows.push({ stage: 'Semifinal', slot: 'SF1', round: 2, homeTeamId: null, awayTeamId: null });
          rows.push({ stage: 'Semifinal', slot: 'SF2', round: 2, homeTeamId: null, awayTeamId: null });
        } else {
          rows.push({ stage: 'Semifinal', slot: 'SF1', round: 1, homeTeamId: q[0].id, awayTeamId: q[3].id });
          rows.push({ stage: 'Semifinal', slot: 'SF2', round: 1, homeTeamId: q[1].id, awayTeamId: q[2].id });
        }
        rows.push({ stage: 'Final', slot: 'F', round: size === 8 ? 3 : 2, homeTeamId: null, awayTeamId: null });
        if (b.thirdPlace) rows.push({ stage: 'Disputa de 3º lugar', slot: 'TP', round: size === 8 ? 3 : 2, homeTeamId: null, awayTeamId: null });
        for (const r of rows) {
          await query(
            'INSERT INTO matches (id, "seasonId", phase, stage, slot, round, "homeTeamId", "awayTeamId") VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
            [newId(), b.seasonId, 'CUP', r.stage, r.slot, r.round, r.homeTeamId, r.awayTeamId],
          );
        }
        await query('UPDATE seasons SET status = $1, "cupSize" = $2, "thirdPlace" = $3 WHERE id = $4', ['Copa em andamento', size, !!b.thirdPlace, b.seasonId]);
        await audit('Copa gerada', `${size} times`); break;
      }
      case 'saveNews': {
        if (!s(b.title) || !s(b.body)) throw new Error('Informe título e texto da notícia.');
        const vals = [b.seasonId || null, s(b.title), s(b.body), s(b.category) || 'Comunicado'];
        if (b.id) await query('UPDATE news SET "seasonId" = $1, title = $2, body = $3, category = $4 WHERE id = $5', [...vals, b.id]);
        else await query('INSERT INTO news (id, "seasonId", title, body, category) VALUES ($1, $2, $3, $4, $5)', [newId(), ...vals]);
        await audit('Notícia salva', vals[1]); break;
      }
      case 'deleteNews': await query('DELETE FROM news WHERE id = $1', [b.id]); await audit('Notícia excluída'); break;
      default: throw new Error('Ação desconhecida.');
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    const msg = e?.code === '23505' ? 'Já existe um registro com esses dados (duplicidade evitada).' : e?.message || 'Erro ao salvar.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
