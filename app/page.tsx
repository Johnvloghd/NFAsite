'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeStandings, cupWinner, isPlayed } from '@/lib/logic';

const TABS = [
  ['inicio', 'Início'], ['classificacao', 'Classificação'], ['jogos', 'Jogos'], ['copa', 'Copa'],
  ['times', 'Times'], ['jogadores', 'Jogadores'], ['estatisticas', 'Estatísticas'],
  ['noticias', 'Notícias'], ['regulamento', 'Regulamento'], ['admin', 'Admin'],
] as const;

export default function Page() {
  const [tab, setTab] = useState<string>('inicio');
  const [data, setData] = useState<any>(null);
  const [seasonId, setSeasonId] = useState<string>('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [filterRound, setFilterRound] = useState(''); const [filterTeam, setFilterTeam] = useState(''); const [filterStatus, setFilterStatus] = useState('');
  const [selTeam, setSelTeam] = useState<any>(null); const [selPlayer, setSelPlayer] = useState<any>(null); const [selMatch, setSelMatch] = useState<any>(null);

  const load = useCallback(async (sid?: string) => {
    const r = await fetch(`/api/data${sid ? `?seasonId=${sid}` : ''}`, { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    setData(j); if (j.season) setSeasonId(j.season.id);
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (payload: any, okMsg = 'Salvo.') => {
    setErr(''); setMsg('');
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || 'Erro ao salvar.'); return null; }
    setMsg(okMsg); await load(payload.seasonId || seasonId); return j;
  };

  const teams = data?.teams || [], players = data?.players || [], matches = data?.matches || [], news = data?.news || [];
  const season = data?.season;
  const table = useMemo(() => computeStandings(teams, matches), [teams, matches]);
  const teamById = useMemo(() => new Map<string, any>(teams.map((t: any) => [t.id, t])), [teams]);
  const playerById = useMemo(() => new Map<string, any>(players.map((p: any) => [p.id, p])), [players]);
  const leagueDone = matches.some((m: any) => m.phase === 'LEAGUE') && matches.filter((m: any) => m.phase === 'LEAGUE').every((m: any) => isPlayed(m));
  const leagueChamp = leagueDone && table[0] ? table[0] : null;
  const final = matches.find((m: any) => m.slot === 'F');
  const cupChampId = final ? cupWinner(final) : null;
  const cupChamp = cupChampId ? teamById.get(cupChampId) : null;

  const playerStats = useMemo(() => players.map((p: any) => {
    let goals = 0, assists = 0, games = new Set<string>();
    for (const m of matches) for (const st of m.stats || []) if (st.playerId === p.id) { goals += st.goals; assists += st.assists; games.add(m.id); }
    const mvps = matches.filter((m: any) => m.mvpPlayerId === p.id).length;
    return { ...p, goals, assists, mvps, games: games.size, team: p.teamId ? teamById.get(p.teamId) : null };
  }), [players, matches, teamById]);
  const scorers = [...playerStats].sort((a, b) => b.goals - a.goals || b.assists - a.assists);
  const assisters = [...playerStats].sort((a, b) => b.assists - a.assists || b.goals - a.goals);
  const mvps = [...playerStats].sort((a, b) => b.mvps - a.mvps);

  const Badge = ({ t, size }: any) => t ? (
    <span className="badge" style={{ borderColor: t.color || '#00ff41', color: t.color || '#00ff41' }}>
      {t.logoUrl ? <img src={t.logoUrl} alt={t.name} /> : t.short}
    </span>) : <span className="badge" style={{ borderColor: '#444', color: '#888' }}>?</span>;

  const MatchRow = ({ m, onClick }: any) => {
    const h = teamById.get(m.homeTeamId), a = teamById.get(m.awayTeamId);
    return (
      <div className="match" onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
        <div className="teamline"><Badge t={h} /><span>{h?.name || 'A definir'}</span></div>
        <div className="score">{m.homeScore ?? '–'} x {m.awayScore ?? '–'}
          {(m.homePens != null || m.awayPens != null) && <div style={{ fontSize: 12 }} className="muted">pênaltis {m.homePens ?? '-'} x {m.awayPens ?? '-'}</div>}
          <div style={{ fontSize: 11, fontWeight: 600 }} className="muted">{m.stage}{m.phase === 'LEAGUE' ? ` · Rodada ${m.round}` : ''} · {m.status}{m.scheduledAt ? ` · ${new Date(m.scheduledAt).toLocaleString('pt-BR')}` : ''}</div>
        </div>
        <div className="teamline right"><span>{a?.name || 'A definir'}</span><Badge t={a} /></div>
      </div>
    );
  };

  const StandingsTable = ({ compact }: any) => (
    <div style={{ overflowX: 'auto' }}><table>
      <thead><tr><th>#</th><th>Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th>{!compact && <><th className="hideMobile">GP</th><th className="hideMobile">GC</th></>}<th>SG</th></tr></thead>
      <tbody>{table.map((t: any) => (
        <tr key={t.id} className={`${t.pos <= 4 ? 'top4' : ''} ${t.pos === 1 ? 'champ' : ''}`}>
          <td className={t.pos === 1 ? 'yellow' : t.pos <= 4 ? 'green' : ''}><b>{t.pos}</b></td>
          <td><div className="teamline"><Badge t={t} /><span>{t.name}{t.pos === 1 ? ' 👑' : ''}</span></div></td>
          <td><b>{t.p}</b></td><td>{t.j}</td><td>{t.v}</td><td>{t.e}</td><td>{t.d}</td>
          {!compact && <><td className="hideMobile">{t.gp}</td><td className="hideMobile">{t.gc}</td></>}<td>{t.sg > 0 ? `+${t.sg}` : t.sg}</td>
        </tr>))}
        {!table.length && <tr><td colSpan={11} className="muted">Nenhum time cadastrado ainda. O admin cadastra os times para a liga começar.</td></tr>}
      </tbody></table></div>
  );

  const Ranking = ({ title, rows, field, label }: any) => (
    <div className="card"><h3>{title}</h3>
      {rows.filter((r: any) => r[field] > 0).slice(0, 10).map((r: any, i: number) => (
        <div key={r.id} className="row" style={{ justifyContent: 'space-between', padding: '7px 0', borderTop: i ? '1px solid #182118' : '0' }}>
          <span>{i + 1}. <b>{r.name}</b> <span className="muted">{r.team?.short || ''}</span></span><b className="green">{r[field]} {label}</b>
        </div>))}
      {!rows.some((r: any) => r[field] > 0) && <p className="muted">Sem registros ainda.</p>}
    </div>
  );

  if (!data) return <main className="wrap"><div className="hero"><div className="logo">N<b>F</b>A</div><p className="muted">Carregando…</p></div></main>;

  const upcoming = matches.filter((m: any) => !isPlayed(m) && m.homeTeamId && m.awayTeamId).slice(0, 6);
  const recent = matches.filter((m: any) => isPlayed(m)).slice(-6).reverse();
  const filtered = matches.filter((m: any) =>
    (!filterRound || String(m.round) === filterRound) &&
    (!filterTeam || m.homeTeamId === filterTeam || m.awayTeamId === filterTeam) &&
    (!filterStatus || m.status === filterStatus));
  const rounds = [...new Set(matches.map((m: any) => m.round))].sort((a: any, b: any) => a - b);

  return (
    <main>
      <header className="hero"><div className="wrap" style={{ paddingBottom: 0 }}>
        <div className="kicker">NFA · HaxBall</div>
        <div className="logo">N<b>F</b>A</div>
        <h1>{season ? season.name : 'NFA'}</h1>
        <p className="muted">{season?.edition} · <span className="green">● {season?.status}</span></p>
        <p>O <b className="yellow">1º da liga leva o título da liga</b>. Os <b className="green">4 melhores vão pra copa</b>.</p>
        {(leagueChamp || cupChamp) && <div className="row">
          {leagueChamp && <div className="card" style={{ borderColor: '#6b5a00' }}>👑 <b className="yellow">Campeão da liga:</b> {leagueChamp.name}</div>}
          {cupChamp && <div className="card" style={{ borderColor: '#00ff41' }}>🏆 <b className="green">Campeão da copa:</b> {cupChamp.name}</div>}
        </div>}
        {data.seasons?.length > 1 && <label style={{ maxWidth: 320, marginTop: 12 }}>Temporada
          <select className="inp" value={seasonId} onChange={(e) => load(e.target.value)}>
            {data.seasons.map((s: any) => <option key={s.id} value={s.id}>{s.name} · {s.edition}{s.archived ? ' (arquivada)' : ''}</option>)}
          </select></label>}
      </div></header>

      <nav className="nav"><div className="wrap" style={{ paddingBottom: 0 }}><div className="navin">
        {TABS.map(([id, label]) => <button key={id} className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
      </div></div></nav>

      <div className="wrap">
        {data.error && <div className="error"><b>Configuração pendente:</b> {data.error}</div>}
        {err && <div className="error">{err}</div>}
        {msg && <div className="notice" style={{ borderColor: '#14532d', background: '#04150a', color: '#b7ffc9' }}>{msg}</div>}

        {tab === 'inicio' && <section className="section grid">
          <div className="grid g3">
            <div className="card"><div className="muted">Times</div><h2>{teams.length}</h2></div>
            <div className="card"><div className="muted">Jogadores</div><h2>{players.length}</h2></div>
            <div className="card"><div className="muted">Jogos disputados</div><h2>{matches.filter((m: any) => isPlayed(m)).length}/{matches.length}</h2></div>
            <div className="card"><div className="muted">Gols na temporada</div><h2>{matches.reduce((a: number, m: any) => a + (isPlayed(m) ? m.homeScore + m.awayScore : 0), 0)}</h2></div>
          </div>
          {!teams.length && <div className="card"><h2>Bora montar a {season?.name || 'temporada'}</h2><p className="muted">Cadastra os times e jogadores no Admin, gera a liga todos contra todos e lança os placares. A tabela, a copa e as estatísticas calculam sozinhas.</p></div>}
          <div className="grid g2">
            <div className="card"><h2>Classificação</h2><StandingsTable compact /></div>
            <div className="grid">
              <div className="card"><h2>Próximos confrontos</h2>{upcoming.map((m: any) => <MatchRow key={m.id} m={m} onClick={() => setSelMatch(m)} />)}{!upcoming.length && <p className="muted">Nenhum jogo pendente.</p>}</div>
              <div className="card"><h2>Últimos resultados</h2>{recent.map((m: any) => <MatchRow key={m.id} m={m} onClick={() => setSelMatch(m)} />)}{!recent.length && <p className="muted">Nenhum resultado ainda.</p>}</div>
            </div>
          </div>
          <div className="grid g3"><Ranking title="Artilharia" rows={scorers} field="goals" label="gols" /><Ranking title="Garçons" rows={assisters} field="assists" label="assist." /><Ranking title="MVPs" rows={mvps} field="mvps" label="MVPs" /></div>
          {!!news.length && <div className="card"><h2>Notícias e comunicados</h2>{news.slice(0, 3).map((n: any) => <article key={n.id} style={{ padding: '10px 0', borderTop: '1px solid #182118' }}><span className="pill">{n.category}</span> <b>{n.title}</b><p className="muted">{n.body}</p></article>)}</div>}
          <Gallery data={data} />
        </section>}

        {tab === 'classificacao' && <section className="section"><div className="card"><h2>Liga — classificação</h2>
          <p className="muted">👑 1º lugar: campeão da liga. Verde: zona da copa (top 4). Desempate: pontos, vitórias, saldo, gols marcados e confronto direto.</p>
          <StandingsTable /></div></section>}

        {tab === 'jogos' && <section className="section grid">
          <div className="card"><h2>Jogos</h2><div className="row">
            <label>Rodada<select className="inp" value={filterRound} onChange={(e) => setFilterRound(e.target.value)}><option value="">Todas</option>{rounds.map((r: any) => <option key={r} value={r}>{r}</option>)}</select></label>
            <label>Time<select className="inp" value={filterTeam} onChange={(e) => setFilterTeam(e.target.value)}><option value="">Todos</option>{teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            <label>Status<select className="inp" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}><option value="">Todos</option>{['Agendado', 'Encerrado', 'Adiado', 'W.O.'].map((s) => <option key={s}>{s}</option>)}</select></label>
          </div></div>
          <div className="card">{filtered.map((m: any) => <MatchRow key={m.id} m={m} onClick={() => setSelMatch(m)} />)}{!filtered.length && <p className="muted">Nenhum jogo com esses filtros.</p>}</div>
          <p className="muted">Toca num jogo pra ver a súmula, MVP e copiar o resultado pro Discord.</p>
        </section>}

        {tab === 'copa' && <section className="section grid">
          <div className="card"><h2>Copa NFA</h2><p className="muted">Os melhores da liga no mata-mata. Empate decide nos pênaltis. O vencedor avança automaticamente.</p></div>
          {['Quartas de final', 'Semifinal', 'Disputa de 3º lugar', 'Final'].map((stage) => {
            const ms = matches.filter((m: any) => m.phase === 'CUP' && m.stage === stage);
            if (!ms.length) return null;
            return <div key={stage} className="card" style={stage === 'Final' ? { borderColor: '#00ff41' } : {}}><h3>{stage === 'Final' ? '🏆 Final' : stage}</h3>
              {ms.map((m: any) => <MatchRow key={m.id} m={m} onClick={() => setSelMatch(m)} />)}</div>;
          })}
          {!matches.some((m: any) => m.phase === 'CUP') && <div className="card"><p className="muted">A copa ainda não foi gerada. Quando a liga estiver definida, o admin gera a copa a partir da classificação (4 ou 8 times).</p></div>}
          {cupChamp && <div className="card" style={{ borderColor: '#ffd60a', textAlign: 'center' }}><div style={{ fontSize: 44 }}>🏆</div><h2 className="yellow">Campeão da copa: {cupChamp.name}</h2></div>}
        </section>}

        {tab === 'times' && <section className="section grid g2">
          {table.map((t: any) => <div key={t.id} className="card" onClick={() => setSelTeam(t)} style={{ cursor: 'pointer' }}>
            <div className="teamline"><Badge t={t} /><div><h3 style={{ margin: 0 }}>{t.name}</h3><span className="muted">{t.pos}º · {t.p} pts · {t.v}V {t.e}E {t.d}D · SG {t.sg}</span></div></div>
            <p className="muted">{players.filter((p: any) => p.teamId === t.id).length} jogadores{t.captain ? ` · Capitão: ${t.captain}` : ''}</p>
          </div>)}
          {!teams.length && <div className="card"><p className="muted">Nenhum time cadastrado ainda.</p></div>}
        </section>}

        {tab === 'jogadores' && <section className="section grid">
          <div className="grid g3"><Ranking title="Artilheiros" rows={scorers} field="goals" label="gols" /><Ranking title="Garçons" rows={assisters} field="assists" label="assist." /><Ranking title="Mais MVPs" rows={mvps} field="mvps" label="MVPs" /></div>
          <div className="card"><h2>Jogadores</h2><table><thead><tr><th>Jogador</th><th>Time</th><th className="hideMobile">Posição</th><th>Gols</th><th>Assist.</th><th>MVP</th><th>Jogos</th></tr></thead>
            <tbody>{playerStats.map((p: any) => <tr key={p.id} onClick={() => setSelPlayer(p)} style={{ cursor: 'pointer' }}>
              <td>{p.photoUrl && <img src={p.photoUrl} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', verticalAlign: 'middle', marginRight: 8 }} />}<b>{p.name}</b>{p.number != null ? <span className="muted"> #{p.number}</span> : ''}</td>
              <td>{p.team?.name || 'Sem time'}</td><td className="hideMobile">{p.position || '—'}</td><td>{p.goals}</td><td>{p.assists}</td><td>{p.mvps}</td><td>{p.games}</td></tr>)}
              {!players.length && <tr><td colSpan={7} className="muted">Nenhum jogador cadastrado ainda.</td></tr>}</tbody></table></div>
        </section>}

        {tab === 'estatisticas' && <section className="section grid">
          <div className="grid g3">
            <StatCard title="Melhor ataque" rows={[...table].sort((a, b) => b.gp - a.gp)} val={(t: any) => `${t.gp} gols`} />
            <StatCard title="Melhor defesa" rows={[...table].filter((t) => t.j > 0).sort((a, b) => a.gc - b.gc)} val={(t: any) => `${t.gc} sofridos`} />
            <StatCard title="Aproveitamento" rows={[...table].sort((a, b) => b.aproveitamento - a.aproveitamento)} val={(t: any) => `${t.aproveitamento}%`} />
          </div>
          <div className="card"><h2>Gols marcados por time</h2>
            {[...table].sort((a, b) => b.gp - a.gp).map((t: any) => {
              const max = Math.max(1, ...table.map((x: any) => x.gp));
              return <div key={t.id} style={{ margin: '10px 0' }}><div className="row" style={{ justifyContent: 'space-between' }}><span>{t.name}</span><b>{t.gp}</b></div><div className="bar"><i style={{ width: `${(t.gp / max) * 100}%` }} /></div></div>;
            })}{!table.length && <p className="muted">Sem dados ainda.</p>}</div>
          <div className="grid g3"><Ranking title="Artilharia" rows={scorers} field="goals" label="gols" /><Ranking title="Assistências" rows={assisters} field="assists" label="assist." /><Ranking title="MVPs" rows={mvps} field="mvps" label="MVPs" /></div>
          <div className="card"><h2>Premiações da temporada</h2>
            <p>👑 Campeão da liga: <b>{leagueChamp?.name || 'a definir'}</b></p>
            <p>🏆 Campeão da copa: <b>{cupChamp?.name || 'a definir'}</b></p>
            <p>⚽ Artilheiro: <b>{scorers[0]?.goals ? scorers[0].name : 'a definir'}</b></p>
            <p>🎯 Garçom: <b>{assisters[0]?.assists ? assisters[0].name : 'a definir'}</b></p>
            <p>⭐ Rei do MVP: <b>{mvps[0]?.mvps ? mvps[0].name : 'a definir'}</b></p></div>
        </section>}

        {tab === 'noticias' && <section className="section grid">
          {news.map((n: any) => <article key={n.id} className="card"><span className="pill">{n.category}</span> <span className="muted">{new Date(n.createdAt).toLocaleDateString('pt-BR')}</span>
            <h2>{n.title}</h2><p style={{ whiteSpace: 'pre-wrap' }}>{n.body}</p></article>)}
          {!news.length && <div className="card"><p className="muted">Nenhum comunicado publicado ainda.</p></div>}
        </section>}

        {tab === 'regulamento' && <section className="section"><div className="card"><h2>Regulamento NFA</h2>
          <h3>Formato</h3><p>Primeiro a <b>liga</b>, todos contra todos. Quem terminar em <b className="yellow">1º lugar ganha o título de campeão da liga</b>. Depois, os <b className="green">4 melhores da liga</b> disputam a <b>copa</b> em mata-mata (semifinais 1º x 4º e 2º x 3º, depois a final). O admin pode configurar a copa com 8 times e disputa de 3º lugar.</p>
          <h3>Pontuação e desempate</h3><p>Vitória: 3 pontos. Empate: 1 ponto. Derrota: 0. Desempate, nesta ordem: pontos, vitórias, saldo de gols, gols marcados e confronto direto.</p>
          <h3>Copa e pênaltis</h3><p>Empate no mata-mata decide nos pênaltis. O vencedor avança automaticamente para a próxima fase.</p>
          <h3>W.O. e adiamento</h3><p>Partida com W.O. conta com o placar lançado pelo admin. Jogo adiado fica marcado como adiado até ser remarcado e jogado.</p>
          <h3>Súmula</h3><p>Gols, assistências e MVP de cada partida alimentam artilharia, garçons, rankings e premiações automaticamente.</p>
        </div></section>}

        {tab === 'admin' && <Admin data={data} act={act} load={load} seasonId={seasonId} setErr={setErr} setMsg={setMsg} />}
      </div>

      {selMatch && <div className="wrap"><div className="card" style={{ borderColor: '#00ff41' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>Detalhe da partida</h2><button className="btn2" onClick={() => setSelMatch(null)}>Fechar</button></div>
        <MatchRow m={selMatch} />
        <p className="muted">{selMatch.venue ? `Local: ${selMatch.venue} · ` : ''}Status: {selMatch.status}</p>
        {selMatch.mvpPlayerId && <p>⭐ MVP: <b>{playerById.get(selMatch.mvpPlayerId)?.name || '—'}</b></p>}
        {!!selMatch.stats?.length && <><h3>Súmula</h3>{selMatch.stats.map((st: any) => <p key={st.id}>{playerById.get(st.playerId)?.name || 'Jogador'} — {st.goals} gol(s), {st.assists} assistência(s)</p>)}</>}
        <button className="btn" onClick={async () => {
          const h = teamById.get(selMatch.homeTeamId), a = teamById.get(selMatch.awayTeamId);
          const text = `🏆 NFA · ${selMatch.stage}\n${h?.name || '?'} ${selMatch.homeScore ?? '-'} x ${selMatch.awayScore ?? '-'} ${a?.name || '?'}${selMatch.homePens != null ? `\nPênaltis: ${selMatch.homePens} x ${selMatch.awayPens}` : ''}${selMatch.mvpPlayerId ? `\n⭐ MVP: ${playerById.get(selMatch.mvpPlayerId)?.name || ''}` : ''}`;
          try { await navigator.clipboard.writeText(text); setMsg('Resultado copiado. É só colar no Discord.'); } catch { setErr(text); }
        }}>Copiar resultado pro Discord</button>
      </div></div>}

      {selTeam && <div className="wrap"><div className="card" style={{ borderColor: selTeam.color }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>{selTeam.name}</h2><button className="btn2" onClick={() => setSelTeam(null)}>Fechar</button></div>
        <p className="muted">{selTeam.pos}º lugar · {selTeam.p} pts · {selTeam.j} jogos · {selTeam.v}V {selTeam.e}E {selTeam.d}D · GP {selTeam.gp} · GC {selTeam.gc} · SG {selTeam.sg} · Aproveitamento {selTeam.aproveitamento}%{selTeam.captain ? ` · Capitão: ${selTeam.captain}` : ''}</p>
        <h3>Elenco</h3>{players.filter((p: any) => p.teamId === selTeam.id).map((p: any) => <p key={p.id}>{p.number != null ? `#${p.number} ` : ''}<b>{p.name}</b> <span className="muted">{p.position}</span></p>)}
        {!players.some((p: any) => p.teamId === selTeam.id) && <p className="muted">Elenco vazio.</p>}
        <h3>Jogos</h3>{matches.filter((m: any) => m.homeTeamId === selTeam.id || m.awayTeamId === selTeam.id).map((m: any) => <MatchRow key={m.id} m={m} onClick={() => setSelMatch(m)} />)}
      </div></div>}

      {selPlayer && <div className="wrap"><div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>{selPlayer.name}</h2><button className="btn2" onClick={() => setSelPlayer(null)}>Fechar</button></div>
        <p className="muted">{selPlayer.team?.name || 'Sem time'}{selPlayer.number != null ? ` · #${selPlayer.number}` : ''}{selPlayer.position ? ` · ${selPlayer.position}` : ''}</p>
        <div className="grid g3">
          <div className="card"><div className="muted">Gols</div><h2>{selPlayer.goals}</h2></div>
          <div className="card"><div className="muted">Assistências</div><h2>{selPlayer.assists}</h2></div>
          <div className="card"><div className="muted">MVPs</div><h2>{selPlayer.mvps}</h2></div>
          <div className="card"><div className="muted">Jogos com súmula</div><h2>{selPlayer.games}</h2></div>
        </div></div></div>}
    </main>
  );
}

function StatCard({ title, rows, val }: any) {
  return <div className="card"><h3>{title}</h3>
    {rows.slice(0, 5).map((t: any, i: number) => <div key={t.id} className="row" style={{ justifyContent: 'space-between', padding: '7px 0', borderTop: i ? '1px solid #182118' : '0' }}><span>{i + 1}. {t.name}</span><b className="green">{val(t)}</b></div>)}
    {!rows.length && <p className="muted">Sem dados ainda.</p>}</div>;
}

function Gallery({ data }: any) {
  const archived = (data.seasons || []).filter((s: any) => s.archived);
  if (!archived.length) return null;
  return <div className="card"><h2>Galeria de campeões</h2>
    {archived.map((s: any) => {
      const teams = (data.allTeams || []).filter((t: any) => t.seasonId === s.id);
      const matches = (data.allMatches || []).filter((m: any) => m.seasonId === s.id);
      const table = computeStandings(teams, matches);
      const fin = matches.find((m: any) => m.slot === 'F');
      const cupId = fin ? cupWinner(fin) : null;
      const cup = teams.find((t: any) => t.id === cupId);
      return <p key={s.id}><b>{s.name} · {s.edition}</b> — 👑 Liga: {table[0]?.name || '—'} · 🏆 Copa: {cup?.name || '—'}</p>;
    })}</div>;
}

function Admin({ data, act, load, seasonId, setErr, setMsg }: any) {
  const [pw, setPw] = useState('');
  const [team, setTeam] = useState<any>({ name: '', short: '', color: '#00ff41', captain: '', logoUrl: '' });
  const [player, setPlayer] = useState<any>({ name: '', teamId: '', number: '', position: '', photoUrl: '' });
  const [seasonForm, setSeasonForm] = useState<any>({ name: '', edition: '', status: 'Montando a temporada' });
  const [newsForm, setNewsForm] = useState<any>({ title: '', body: '', category: 'Comunicado' });
  const [editMatch, setEditMatch] = useState<any>(null);
  const [stat, setStat] = useState<any>({ playerId: '', goals: 0, assists: 0 });
  const [cupSize, setCupSize] = useState(4); const [third, setThird] = useState(false);
  const [idaVolta, setIdaVolta] = useState(false);
  const teams = data.teams || [], players = data.players || [], matches = data.matches || [];
  const confirmDel = (label: string, payload: any) => { if (window.confirm(`Excluir ${label}? Isso não tem volta.`)) act(payload, 'Excluído.'); };

  if (!data.adminConfigured) return <section className="section"><div className="error">Admin bloqueado: configure <b>ADMIN_PASSWORD</b> e <b>SESSION_SECRET</b> nas variáveis de ambiente da Vercel e faça um novo deploy.</div></section>;
  if (!data.isAdmin) return <section className="section"><div className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
    <h2>Admin NFA</h2><p className="muted">Área do organizador. Visitante só acompanha; só o admin altera a competição.</p>
    <form className="form" onSubmit={async (e) => { e.preventDefault(); setErr('');
      const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || 'Senha incorreta.'); else { setMsg('Admin liberado.'); load(seasonId); } }}>
      <label>Senha do admin<input className="inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
      <button className="btn">Entrar</button></form></div></section>;

  return <section className="section grid">
    <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Painel administrativo</h2>
      <button className="btn2" onClick={async () => { await fetch('/api/logout', { method: 'POST' }); load(seasonId); }}>Sair</button></div>

    <div className="grid g2">
      <div className="card"><h3>{team.id ? 'Editar time' : 'Cadastrar time'}</h3>
        <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'saveTeam', seasonId, ...team }, 'Time salvo.')) setTeam({ name: '', short: '', color: '#00ff41', captain: '', logoUrl: '' }); }}>
          <label>Nome<input className="inp" value={team.name} onChange={(e) => setTeam({ ...team, name: e.target.value })} required /></label>
          <div className="row"><label>Sigla<input className="inp" value={team.short} maxLength={5} onChange={(e) => setTeam({ ...team, short: e.target.value })} required /></label>
          <label>Cor oficial<input className="inp" type="color" value={team.color} onChange={(e) => setTeam({ ...team, color: e.target.value })} /></label></div>
          <label>Capitão<input className="inp" value={team.captain} onChange={(e) => setTeam({ ...team, captain: e.target.value })} /></label>
          <label>Escudo (URL da imagem)<input className="inp" value={team.logoUrl} placeholder="https://…" onChange={(e) => setTeam({ ...team, logoUrl: e.target.value })} /></label>
          <p className="muted" style={{ margin: 0 }}>Escudo por URL: cola o link de uma imagem já hospedada. Sem URL, o site usa a sigla na cor do time.</p>
          <button className="btn">{team.id ? 'Salvar time' : 'Cadastrar time'}</button>
          {team.id && <button type="button" className="btn2" onClick={() => setTeam({ name: '', short: '', color: '#00ff41', captain: '', logoUrl: '' })}>Cancelar edição</button>}
        </form>
        {teams.map((t: any) => <div key={t.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #182118' }}>
          <span><b style={{ color: t.color }}>{t.short}</b> {t.name}</span>
          <span className="row" style={{ flex: '0 1 auto' }}><button className="btn2" onClick={() => setTeam(t)}>Editar</button>
          <button className="btnDanger" onClick={() => confirmDel(`o time ${t.name}`, { action: 'deleteTeam', id: t.id })}>Excluir</button></span></div>)}
      </div>

      <div className="card"><h3>{player.id ? 'Editar jogador' : 'Cadastrar jogador'}</h3>
        <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'savePlayer', seasonId, ...player }, 'Jogador salvo.')) setPlayer({ name: '', teamId: '', number: '', position: '', photoUrl: '' }); }}>
          <label>Nome / nick<input className="inp" value={player.name} onChange={(e) => setPlayer({ ...player, name: e.target.value })} required /></label>
          <label>Time<select className="inp" value={player.teamId || ''} onChange={(e) => setPlayer({ ...player, teamId: e.target.value })}><option value="">Sem time</option>{teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <div className="row"><label>Número<input className="inp" type="number" value={player.number ?? ''} onChange={(e) => setPlayer({ ...player, number: e.target.value })} /></label>
          <label>Posição<input className="inp" value={player.position} placeholder="GK, DEF, ATK…" onChange={(e) => setPlayer({ ...player, position: e.target.value })} /></label></div>
          <label>Foto (URL)<input className="inp" value={player.photoUrl} placeholder="https://…" onChange={(e) => setPlayer({ ...player, photoUrl: e.target.value })} /></label>
          <button className="btn">{player.id ? 'Salvar jogador' : 'Cadastrar jogador'}</button>
          {player.id && <button type="button" className="btn2" onClick={() => setPlayer({ name: '', teamId: '', number: '', position: '', photoUrl: '' })}>Cancelar edição</button>}
        </form>
        {players.map((p: any) => <div key={p.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #182118' }}>
          <span><b>{p.name}</b> <span className="muted">{teams.find((t: any) => t.id === p.teamId)?.short || ''}</span></span>
          <span className="row" style={{ flex: '0 1 auto' }}><button className="btn2" onClick={() => setPlayer(p)}>Editar</button>
          <button className="btnDanger" onClick={() => confirmDel(`o jogador ${p.name}`, { action: 'deletePlayer', id: p.id })}>Excluir</button></span></div>)}
      </div>
    </div>

    <div className="grid g2">
      <div className="card"><h3>Liga</h3>
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={idaVolta} onChange={(e) => setIdaVolta(e.target.checked)} style={{ flex: '0 0 auto', width: 22, height: 22 }} /> Ida e volta (desmarcado = só ida)</label>
        <p className="muted">Gerar de novo apaga os jogos atuais da liga e os placares lançados nela.</p>
        <button className="btn" onClick={() => { if (window.confirm('Gerar a liga todos contra todos? Os jogos atuais da liga serão apagados.')) act({ action: 'generateLeague', seasonId, homeAndAway: idaVolta }, 'Liga gerada.'); }}>Gerar jogos da liga</button>
      </div>
      <div className="card"><h3>Copa</h3>
        <label>Participantes<select className="inp" value={cupSize} onChange={(e) => setCupSize(Number(e.target.value))}><option value={4}>4 melhores (semifinais)</option><option value={8}>8 melhores (quartas)</option></select></label>
        <label className="row" style={{ justifyContent: 'flex-start', margin: '10px 0' }}><input type="checkbox" checked={third} onChange={(e) => setThird(e.target.checked)} style={{ flex: '0 0 auto', width: 22, height: 22 }} /> Disputa de 3º lugar</label>
        <button className="btn" onClick={() => { if (window.confirm('Gerar a copa a partir da classificação atual? A copa atual será apagada.')) act({ action: 'generateCup', seasonId, cupSize, thirdPlace: third }, 'Copa gerada.'); }}>Gerar copa da classificação</button>
      </div>
    </div>

    <div className="card"><h3>Jogos — lançar / corrigir resultado</h3>
      {matches.map((m: any) => {
        const h = teams.find((t: any) => t.id === m.homeTeamId), a = teams.find((t: any) => t.id === m.awayTeamId);
        return <div key={m.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #182118' }}>
          <span>{m.stage}{m.phase === 'LEAGUE' ? ` R${m.round}` : ''}: <b>{h?.name || 'A definir'} {m.homeScore ?? '-'} x {m.awayScore ?? '-'} {a?.name || 'A definir'}</b> <span className="muted">({m.status})</span></span>
          <span className="row" style={{ flex: '0 1 auto' }}><button className="btn2" onClick={() => setEditMatch({ ...m, scheduledAt: m.scheduledAt ? new Date(m.scheduledAt).toISOString().slice(0, 16) : '' })}>Editar</button>
          <button className="btnDanger" onClick={() => confirmDel('este jogo', { action: 'deleteMatch', id: m.id })}>Excluir</button></span></div>;
      })}
      {!matches.length && <p className="muted">Nenhum jogo ainda. Cadastra os times e gera a liga.</p>}
      {editMatch && <form className="form" style={{ marginTop: 14, borderTop: '1px solid #2a3a2c', paddingTop: 14 }} onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'updateMatch', ...editMatch }, 'Jogo atualizado. Tabela e copa recalculadas.')) setEditMatch(null); }}>
        <h3>Editar jogo — {editMatch.stage}</h3>
        <div className="row">
          <label>Mandante<select className="inp" value={editMatch.homeTeamId || ''} onChange={(e) => setEditMatch({ ...editMatch, homeTeamId: e.target.value })}><option value="">A definir</option>{teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label>Visitante<select className="inp" value={editMatch.awayTeamId || ''} onChange={(e) => setEditMatch({ ...editMatch, awayTeamId: e.target.value })}><option value="">A definir</option>{teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        </div>
        <div className="row">
          <label>Gols mandante<input className="inp" type="number" min="0" value={editMatch.homeScore ?? ''} onChange={(e) => setEditMatch({ ...editMatch, homeScore: e.target.value })} /></label>
          <label>Gols visitante<input className="inp" type="number" min="0" value={editMatch.awayScore ?? ''} onChange={(e) => setEditMatch({ ...editMatch, awayScore: e.target.value })} /></label>
          <label>Status<select className="inp" value={editMatch.status} onChange={(e) => setEditMatch({ ...editMatch, status: e.target.value })}>{['Agendado', 'Encerrado', 'Adiado', 'W.O.'].map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        {editMatch.phase === 'CUP' && <div className="row">
          <label>Pênaltis mandante<input className="inp" type="number" min="0" value={editMatch.homePens ?? ''} onChange={(e) => setEditMatch({ ...editMatch, homePens: e.target.value })} /></label>
          <label>Pênaltis visitante<input className="inp" type="number" min="0" value={editMatch.awayPens ?? ''} onChange={(e) => setEditMatch({ ...editMatch, awayPens: e.target.value })} /></label>
        </div>}
        <div className="row">
          <label>Data e hora<input className="inp" type="datetime-local" value={editMatch.scheduledAt || ''} onChange={(e) => setEditMatch({ ...editMatch, scheduledAt: e.target.value })} /></label>
          <label>Local / sala<input className="inp" value={editMatch.venue || ''} onChange={(e) => setEditMatch({ ...editMatch, venue: e.target.value })} /></label>
          <label>Rodada<input className="inp" type="number" min="1" value={editMatch.round} onChange={(e) => setEditMatch({ ...editMatch, round: e.target.value })} /></label>
          <label>MVP<select className="inp" value={editMatch.mvpPlayerId || ''} onChange={(e) => setEditMatch({ ...editMatch, mvpPlayerId: e.target.value })}><option value="">Sem MVP</option>{players.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </div>
        <div className="row"><button className="btn">Salvar jogo</button><button type="button" className="btn2" onClick={() => setEditMatch(null)}>Cancelar</button></div>
        <h3>Súmula (gols e assistências)</h3>
        {(matches.find((m: any) => m.id === editMatch.id)?.stats || []).map((st: any) => (
          <div key={st.id} className="row" style={{ justifyContent: 'space-between' }}>
            <span>{players.find((p: any) => p.id === st.playerId)?.name}: {st.goals} gol(s), {st.assists} assist.</span>
            <button type="button" className="btnDanger" onClick={() => act({ action: 'deleteStat', id: st.id }, 'Súmula removida.')}>Remover</button></div>))}
        <div className="row">
          <label>Jogador<select className="inp" value={stat.playerId} onChange={(e) => setStat({ ...stat, playerId: e.target.value })}><option value="">Escolhe</option>{players.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Gols<input className="inp" type="number" min="0" value={stat.goals} onChange={(e) => setStat({ ...stat, goals: e.target.value })} /></label>
          <label>Assistências<input className="inp" type="number" min="0" value={stat.assists} onChange={(e) => setStat({ ...stat, assists: e.target.value })} /></label>
          <button type="button" className="btn2" onClick={() => stat.playerId ? act({ action: 'saveStat', matchId: editMatch.id, ...stat }, 'Súmula salva.') : setErr('Escolhe o jogador da súmula.')}>Salvar súmula</button>
        </div>
      </form>}
    </div>

    <div className="grid g2">
      <div className="card"><h3>{newsForm.id ? 'Editar notícia' : 'Publicar notícia / comunicado'}</h3>
        <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'saveNews', seasonId, ...newsForm }, 'Notícia publicada.')) setNewsForm({ title: '', body: '', category: 'Comunicado' }); }}>
          <label>Título<input className="inp" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} required /></label>
          <label>Categoria<select className="inp" value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}>{['Comunicado', 'Rodada', 'Transferência', 'Premiação', 'Inscrições', 'Resultado'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Texto<textarea className="inp" rows={5} value={newsForm.body} onChange={(e) => setNewsForm({ ...newsForm, body: e.target.value })} required /></label>
          <button className="btn">Publicar</button>
          {newsForm.id && <button type="button" className="btn2" onClick={() => setNewsForm({ title: '', body: '', category: 'Comunicado' })}>Cancelar edição</button>}
        </form>
        {(data.news || []).map((n: any) => <div key={n.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #182118' }}>
          <span><b>{n.title}</b></span><span className="row" style={{ flex: '0 1 auto' }}>
          <button className="btn2" onClick={() => setNewsForm(n)}>Editar</button>
          <button className="btnDanger" onClick={() => confirmDel('esta notícia', { action: 'deleteNews', id: n.id })}>Excluir</button></span></div>)}
      </div>

      <div className="card"><h3>Temporadas</h3>
        <p className="muted">Atual: <b>{data.season?.name} · {data.season?.edition}</b> ({data.season?.status})</p>
        <div className="row">
          <button className="btn2" onClick={() => act({ action: 'updateSeason', id: seasonId, name: data.season.name, edition: data.season.edition, status: 'Encerrada', archived: true }, 'Temporada arquivada. Ela entra na galeria de campeões.')}>Arquivar temporada atual</button>
        </div>
        <form className="form" style={{ marginTop: 14 }} onSubmit={async (e) => { e.preventDefault(); const j = await act({ action: 'createSeason', ...seasonForm }, 'Nova temporada criada.'); if (j?.seasonId) load(j.seasonId); }}>
          <label>Nome da nova temporada<input className="inp" value={seasonForm.name} placeholder="Temporada 2" onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })} required /></label>
          <label>Edição<input className="inp" value={seasonForm.edition} placeholder="2ª edição" onChange={(e) => setSeasonForm({ ...seasonForm, edition: e.target.value })} required /></label>
          <label>Status<select className="inp" value={seasonForm.status} onChange={(e) => setSeasonForm({ ...seasonForm, status: e.target.value })}>{['Montando a temporada', 'Inscrições abertas', 'Liga em andamento', 'Copa em andamento', 'Encerrada'].map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="btn">Criar temporada</button>
        </form>
        {(data.seasons || []).map((s: any) => <div key={s.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #182118' }}>
          <span>{s.name} · {s.edition}{s.archived ? ' (arquivada)' : ''}</span>
          <button className="btnDanger" onClick={() => confirmDel(`a temporada ${s.name} e todos os dados dela`, { action: 'deleteSeason', id: s.id })}>Excluir</button></div>)}
      </div>
    </div>

    {!!data.audit?.length && <div className="card"><h3>Histórico de alterações</h3>
      {data.audit.map((a: any) => <p key={a.id} className="muted" style={{ margin: '6px 0' }}>{new Date(a.createdAt).toLocaleString('pt-BR')} — <b style={{ color: '#fff' }}>{a.action}</b> {a.detail}</p>)}</div>}
  </section>;
}
