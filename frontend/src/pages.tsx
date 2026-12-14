import { useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Avatar, Crest, DivisionPill, Empty, MatchCard, PageHeading, RecordCells, SectionHeading, TeamIdentity, recordColumns } from './components';
import { byKickoff, divisions, statNames, stats } from './league';
import type { Leader, LeagueData, Stat, Team } from './types/league';

function Filter({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const id = useId();
  return <div className="filter"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={event => onChange(event.target.value)}>{children}</select></div>;
}

export function SchedulePage({ data, teams }: { data: LeagueData; teams: Record<string, Team> }) {
  const [week, setWeek] = useState('all');
  const [division, setDivision] = useState('all');
  const [status, setStatus] = useState('all');
  const weeks = [...new Set(data.schedule.map(match => match.week))].sort((a, b) => a - b);
  const filtered = data.schedule.filter(match => (week === 'all' || String(match.week) === week)
    && (division === 'all' || match.division === division)
    && (status === 'all' || (status === 'final' ? match.score !== null : match.score === null))).sort(byKickoff);
  return <div className={`container page-content page-scene scene-${division}`}><PageHeading kicker="GAME CENTER / SCHEDULE" title="詳細賽程" description={`${data.overview.season} · 賽程與歷史比分，時間皆為臺灣時間。`} />
    <div className="filters panel"><Filter label="週次" value={week} onChange={setWeek}><option value="all">全部週次</option>{weeks.map(w => <option key={w} value={w}>第 {w} 週</option>)}</Filter>
      <Filter label="分區" value={division} onChange={setDivision}><option value="all">全聯盟</option><option value="A">白區 / A</option><option value="B">黑區 / B</option><option value="cross">跨分區戰</option></Filter>
      <Filter label="比賽狀態" value={status} onChange={setStatus}><option value="all">全部</option><option value="final">已完賽</option><option value="scheduled">未開打</option></Filter>
      <span className="result-count" role="status">共 {filtered.length} 場賽事</span></div>
    {filtered.length ? <div className="match-list">{filtered.map(game => <MatchCard key={game.id} match={game} teams={teams} />)}</div> : <Empty>沒有符合篩選條件的賽事。</Empty>}
  </div>;
}

type SortKey = Stat | 'name' | 'number' | 'team';

export function StatsPage({ data, teams }: { data: LeagueData; teams: Record<string, Team> }) {
  const [category, setCategory] = useState<Stat>('TD');
  const [division, setDivision] = useState('all');
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'TD', asc: false });
  const eligible = data.leaders[category].filter(player => division === 'all' || player.division === division);
  const rankings = new Map(eligible.map((player, index) => [player.player_id, index + 1]));
  const sortValue = (player: Leader, key: SortKey) => key === 'team' ? teams[player.team_id].name
    : key === 'name' || key === 'number' ? player[key] : player.stats[key];
  const rows = [...eligible].sort((a, b) => {
    const x = sortValue(a, sort.key), y = sortValue(b, sort.key);
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh-Hant')) * (sort.asc ? 1 : -1);
  });
  function sortable(key: SortKey, label: string) {
    const active = sort.key === key;
    const Icon = active ? sort.asc ? ArrowUp : ArrowDown : ArrowUpDown;
    return <th key={key} scope="col" aria-sort={active ? sort.asc ? 'ascending' : 'descending' : undefined}>
      <button className="sort-button" onClick={() => setSort({ key, asc: active ? !sort.asc : key === 'name' || key === 'team' || key === 'number' })}>{label}<Icon size={13} /></button>
    </th>;
  }
  return <div className={`container page-content page-scene scene-${division}`}><PageHeading kicker="PLAYER PERFORMANCE / STATS" title="詳細數據" description={`${data.overview.season} · 瀏覽完整排行榜，點擊欄位標題可切換排序。`} />
    <div className="filters panel"><div className="stat-tabs" role="group" aria-label="數據分類">{stats.map(stat => <button key={stat} aria-pressed={category === stat} onClick={() => { setCategory(stat); setSort({ key: stat, asc: false }); }}>
      {statNames[stat]} <small>{stat}</small></button>)}</div>
      <Filter label="分區" value={division} onChange={setDivision}><option value="all">全聯盟</option><option value="A">白區 / A</option><option value="B">黑區 / B</option></Filter>
      <span className="result-count" role="status">共 {rows.length} 位球員</span></div>
    {rows.length ? <div className="panel table-scroll" tabIndex={0} role="region" aria-label={`${statNames[category]}排行榜`}><table>
      <thead><tr><th scope="col">排名</th>{sortable('name', '球員')}{sortable('number', '背號')}{sortable('team', '球隊')}<th scope="col">分區</th>{stats.map(stat => sortable(stat, stat))}</tr></thead>
      <tbody>{rows.map(p => <tr key={p.player_id}><td className="rank">{rankings.get(p.player_id)}</td><th scope="row"><span className="table-identity"><Avatar player={p} />{p.name}</span></th>
        <td>#{p.number}</td><td><TeamIdentity team={teams[p.team_id]} /></td><td><DivisionPill division={p.division} /></td>{stats.map(stat => <td key={stat} className={stat === category ? 'stat-value' : undefined}>{p.stats[stat]}</td>)}</tr>)}</tbody>
    </table></div> : <Empty>沒有符合條件的球員數據。</Empty>}
  </div>;
}

export function TeamsPage({ data }: { data: LeagueData }) {
  const [division, setDivision] = useState('all');
  return <div className={`container page-content page-scene scene-${division}`}><PageHeading kicker="CLUB DIRECTORY / TEAMS" title="隊伍與歷史戰績" description={`兩大分區、${data.teams.length} 支球隊。探索各隊的本季陣容、逐場賽果與歷屆紀錄。`} />
    <div className="filters panel"><Filter label="分區視角" value={division} onChange={setDivision}><option value="all">全聯盟</option><option value="A">白區 / A</option><option value="B">黑區 / B</option></Filter></div>
    <div className="two-grid">{divisions.filter(value => division === 'all' || value === division).map(division => <section className={`panel division-panel division-${division}`} key={division}>
      <div className="division-heading"><h2><DivisionPill division={division} /></h2><span>DIVISION {division}</span></div>
      <div className="team-list">{data.teams.filter(team => team.division === division).map(team => <Link className="team-card" to={`/teams/${team.id}`} key={team.id}>
        <Crest team={team} /><div><h3>{team.name}</h3><p>{team.english}</p></div><ArrowRight size={19} />
      </Link>)}</div>
    </section>)}</div>
  </div>;
}

export function TeamPage({ data, teams }: { data: LeagueData; teams: Record<string, Team> }) {
  const { teamId } = useParams();
  const team = teamId && Object.hasOwn(teams, teamId) ? teams[teamId] : undefined;
  if (!team) return <NotFound team />;
  const results = data.schedule.filter(game => game.score && (game.home_id === team.id || game.away_id === team.id)).sort((a, b) => byKickoff(b, a));
  return <div className={`container page-content page-scene scene-${team.division} team-page`}>
    <Link className="text-link back" to="/teams"><ArrowLeft size={17} />返回隊伍總覽</Link>
    <header className={`team-heading panel division-panel division-${team.division}`}><Crest team={team} /><div><DivisionPill division={team.division} /><h1>{team.name}</h1><p>{team.english} · {data.overview.season}</p></div></header>
    <section><SectionHeading kicker="01 / ACTIVE ROSTER" title="本季球員名單" />
      {team.roster.length ? <div className="three-grid">{team.roster.map(player => <article className="panel roster-card" key={player.player_id}>
        <div className="roster-identity"><Avatar player={player} /><div><h3>{player.name}</h3><p>{player.position}</p></div><strong>#{player.number}</strong></div>
        <dl>{stats.map(stat => <div key={stat}><dt>{stat}</dt><dd>{player.stats[stat]}</dd></div>)}</dl>
      </article>)}</div> : <Empty>球員名單尚未公布。</Empty>}
    </section>
    <section><SectionHeading kicker="02 / GAME RESULTS" title="本季逐場賽果" />
      {results.length ? <div className="match-list">{results.map(match => <MatchCard key={match.id} match={match} teams={teams} />)}</div> : <Empty>本季尚未有完賽紀錄。</Empty>}
    </section>
    <section><SectionHeading kicker="03 / HISTORICAL RECORDS" title="歷屆賽季戰績" />
      {team.history.length ? <div className="panel table-scroll" tabIndex={0} role="region" aria-label="歷屆賽季戰績"><table><thead><tr><th scope="col">賽季</th><th scope="col">最終成績</th>
        {recordColumns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr></thead><tbody>{team.history.map(record => <tr key={record.season}><th scope="row">{record.season}</th><td>{record.finish}</td><RecordCells record={record} /></tr>)}</tbody></table></div> : <Empty>尚無歷屆戰績。</Empty>}
    </section>
  </div>;
}

export function NotFound({ team = false }: { team?: boolean }) {
  return <div className="container page-content"><PageHeading kicker="404 / FFXL" title={team ? '找不到這支球隊' : '找不到這個頁面'} description="請確認網址，或返回總覽。" /><Link className="primary-button" to={team ? '/teams' : '/'}>返回{team ? '隊伍總覽' : '首頁'} <ArrowRight size={17} /></Link></div>;
}
