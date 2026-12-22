export type TeamLike = { id: string; name: string; short: string; color?: string; logoUrl?: string; captain?: string };
export type MatchLike = {
  id: string; phase: string; stage: string; slot?: string; round: number;
  homeTeamId: string | null; awayTeamId: string | null;
  homeScore: number | null; awayScore: number | null;
  homePens?: number | null; awayPens?: number | null; status: string;
};
export type Standing = TeamLike & { pos: number; p: number; j: number; v: number; e: number; d: number; gp: number; gc: number; sg: number; aproveitamento: number };

export const isPlayed = (m: MatchLike) =>
  (m.status === 'Encerrado' || m.status === 'W.O.') && m.homeScore != null && m.awayScore != null && !!m.homeTeamId && !!m.awayTeamId;

export function computeStandings(teams: TeamLike[], matches: MatchLike[]): Standing[] {
  const map = new Map<string, Standing>();
  for (const t of teams) map.set(t.id, { ...t, pos: 0, p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0, aproveitamento: 0 });
  const league = matches.filter((m) => m.phase === 'LEAGUE' && isPlayed(m));
  for (const m of league) {
    const h = map.get(m.homeTeamId!)!, a = map.get(m.awayTeamId!)!;
    if (!h || !a) continue;
    h.j++; a.j++; h.gp += m.homeScore!; h.gc += m.awayScore!; a.gp += m.awayScore!; a.gc += m.homeScore!;
    if (m.homeScore! > m.awayScore!) { h.v++; h.p += 3; a.d++; }
    else if (m.homeScore! < m.awayScore!) { a.v++; a.p += 3; h.d++; }
    else { h.e++; a.e++; h.p++; a.p++; }
  }
  const rows = [...map.values()];
  for (const r of rows) { r.sg = r.gp - r.gc; r.aproveitamento = r.j ? Math.round((r.p / (r.j * 3)) * 100) : 0; }
  const h2h = (x: Standing, y: Standing) => {
    let xp = 0, yp = 0, xg = 0, yg = 0;
    for (const m of league) {
      const ids = [m.homeTeamId, m.awayTeamId];
      if (!ids.includes(x.id) || !ids.includes(y.id)) continue;
      const xs = m.homeTeamId === x.id ? m.homeScore! : m.awayScore!;
      const ys = m.homeTeamId === y.id ? m.homeScore! : m.awayScore!;
      xg += xs; yg += ys;
      if (xs > ys) xp += 3; else if (ys > xs) yp += 3; else { xp++; yp++; }
    }
    return yp - xp || yg - xg;
  };
  rows.sort((x, y) => y.p - x.p || y.v - x.v || y.sg - x.sg || y.gp - x.gp || h2h(x, y) || x.name.localeCompare(y.name));
  rows.forEach((r, i) => (r.pos = i + 1));
  return rows;
}

export function cupWinner(m: MatchLike): string | null {
  if (!isPlayed(m)) return null;
  if (m.homeScore! > m.awayScore!) return m.homeTeamId;
  if (m.awayScore! > m.homeScore!) return m.awayTeamId;
  if (m.homePens != null && m.awayPens != null && m.homePens !== m.awayPens)
    return m.homePens > m.awayPens ? m.homeTeamId : m.awayTeamId;
  return null;
}
export function cupLoser(m: MatchLike): string | null {
  const w = cupWinner(m);
  if (!w) return null;
  return w === m.homeTeamId ? m.awayTeamId : m.homeTeamId;
}

/** Todos contra todos (método do círculo). Retorna rodadas de pares [mandante, visitante]. */
export function roundRobin(teamIds: string[], homeAndAway: boolean): { round: number; home: string; away: string }[] {
  const ids = [...teamIds];
  if (ids.length < 2) return [];
  if (ids.length % 2) ids.push('__bye__');
  const n = ids.length, rounds: { round: number; home: string; away: string }[] = [];
  let arr = [...ids];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i], b = arr[n - 1 - i];
      if (a === '__bye__' || b === '__bye__') continue;
      const flip = (r + i) % 2 === 1;
      rounds.push({ round: r + 1, home: flip ? b : a, away: flip ? a : b });
    }
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  if (homeAndAway) {
    const first = [...rounds];
    for (const g of first) rounds.push({ round: g.round + (n - 1), home: g.away, away: g.home });
  }
  return rounds;
}

export const CUP_NEXT: Record<string, { slot: string; side: 'home' | 'away' }> = {
  QF1: { slot: 'SF1', side: 'home' }, QF2: { slot: 'SF1', side: 'away' },
  QF3: { slot: 'SF2', side: 'home' }, QF4: { slot: 'SF2', side: 'away' },
  SF1: { slot: 'F', side: 'home' }, SF2: { slot: 'F', side: 'away' },
};
