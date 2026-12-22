import { computeStandings, roundRobin, cupWinner } from '../lib/logic';
import assert from 'assert';

const teams = ['A', 'B', 'C', 'D'].map((id) => ({ id, name: `Time ${id}`, short: id }));
const games = roundRobin(teams.map((t) => t.id), false);
assert.equal(games.length, 6, '4 times só ida = 6 jogos');
assert.equal(roundRobin(teams.map((t) => t.id), true).length, 12, 'ida e volta = 12 jogos');
assert.equal(roundRobin(['A', 'B', 'C', 'D', 'E'], false).length, 10, '5 times = 10 jogos');

const mk = (h: string, a: string, hs: number, as: number, extra: any = {}) => ({
  id: `${h}${a}`, phase: 'LEAGUE', stage: 'Liga', round: 1, homeTeamId: h, awayTeamId: a,
  homeScore: hs, awayScore: as, status: 'Encerrado', ...extra,
});
const table = computeStandings(teams, [mk('A', 'B', 3, 0), mk('C', 'D', 1, 1), mk('A', 'C', 2, 0), mk('B', 'D', 1, 0), mk('A', 'D', 1, 0), mk('B', 'C', 2, 2)]);
assert.equal(table[0].id, 'A'); assert.equal(table[0].p, 9); assert.equal(table[0].sg, 6);
assert.equal(table[1].id, 'B', 'B vence desempate por vitórias');
// confronto direto: X e Y empatados em tudo, X venceu Y
const t2 = computeStandings(
  [{ id: 'X', name: 'X', short: 'X' }, { id: 'Y', name: 'Y', short: 'Y' }, { id: 'Z', name: 'Z', short: 'Z' }],
  [mk('X', 'Y', 1, 0), mk('Z', 'X', 1, 0), mk('Y', 'Z', 1, 0)],
);
assert.deepEqual(t2.map((r) => r.id), ['X', 'Y', 'Z'], 'ciclo de confronto direto mantém ordem estável sem quebrar');

const semi = { ...mk('A', 'D', 2, 2), phase: 'CUP', stage: 'Semifinal', slot: 'SF1', homePens: 4, awayPens: 3 };
assert.equal(cupWinner(semi as any), 'A', 'empate na copa decide nos pênaltis');
assert.equal(cupWinner({ ...semi, homePens: null, awayPens: null } as any), null, 'sem pênaltis, sem vencedor');
console.log('OK: lógica de liga, desempate, geração de jogos e copa/pênaltis passou.');
