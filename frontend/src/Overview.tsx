import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, Crest, DivisionPill, Empty, InstagramFeed, SectionHeading, TeamIdentity } from './components';
import { byKickoff, date, divisions, statNames, stats, time } from './league';
import type { Division, LeagueData, Stat, Team } from './types/league';

type Scene = 'all' | Division;
const sceneLabels: Record<Scene, string> = { all: '全聯盟總覽', A: '白區視角', B: '黑區視角' };

export default function Overview({ data, teams }: { data: LeagueData; teams: Record<string, Team> }) {
  const { overview, standings } = data;
  const [scene, setScene] = useState<Scene>('all');
  const [category, setCategory] = useState<Stat>('TD');
  const reducedMotion = useReducedMotion();
  const now = Date.now();
  const upcoming = data.schedule.filter(game => !game.score && Date.parse(game.kickoff) >= now).sort(byKickoff);
  const recent = data.schedule.filter(game => game.score || Date.parse(game.kickoff) < now).sort((a, b) => byKickoff(b, a));
  const tickerGames = [...upcoming, ...recent].slice(0, 3);
  const posts = [...data.ig_feed].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 3);
  const visibleDivisions = scene === 'all' ? divisions : [scene];
  const leaders = data.leaders[category].filter(player => scene === 'all' || player.division === scene).slice(0, 3);
  const first = leaders[0];

  return <>
    <section className="hero-stage">
      <div className="hero-stage-art" aria-hidden="true"><div className="hero-white" /><div className="hero-black" /><div className="hero-scan" /><span className="hero-watermark">FFXL</span></div>
      <div className="container hero-stage-inner">
        <div className="stage-topline"><span><i className="signal" /> THE LEAGUE IS ON</span><span>TAIWAN / FLAG FOOTBALL</span></div>
        <div className="hero-copy"><p className="eyebrow">FFXL / {overview.season}</p><h1>{overview.tagline.split('，').map((part, index) => <span key={index}>{part}</span>)}</h1>
          <div className="hero-meta"><span><CalendarDays />{overview.season}</span><span><MapPin />{overview.location}</span><span>{data.teams.length} 支球隊</span></div>
          <Link className="primary-button" to="/schedule">進入賽事中心 <ArrowRight size={18} /></Link>
        </div>
        <div className="hero-scoreboard" aria-label="跨分區勝場">
          <div className="scoreboard-label">CROSS DIVISION <span> / </span> 跨區勝場</div>
          <div className="scoreboard-sides">{divisions.map(division => {
            const team = teams[standings[division][0]?.team_id];
            return <div className={`score-side score-${division}`} key={division}><span>{division === 'A' ? 'WHITE' : 'BLACK'} DIVISION</span><strong>{overview.cross_division_wins[division]}</strong><small>{division === 'A' ? '白區' : '黑區'} · 分區 {division}</small>{team && <TeamIdentity team={team} />}</div>;
          })}<div className="score-vs">VS</div></div>
        </div>
        <div className="stage-index" aria-hidden="true">01 <span>/</span> THE RIVALRY</div>
      </div>
      <div className="live-ticker"><div className="ticker-label"><i className="signal" /> GAME CENTER</div><div className="ticker-window">{tickerGames.length ? <div className="ticker-track">{[0, 1].map(copy => <div className="ticker-group" key={copy} aria-hidden={copy === 1}>{tickerGames.map(game => <span className="ticker-item" key={game.id}><b>W{String(game.week).padStart(2, '0')}</b> {teams[game.home_id]?.name} <em>VS</em> {teams[game.away_id]?.name} <time dateTime={game.kickoff}>{date(game.kickoff)} · {time(game.kickoff)}</time></span>)}</div>)}</div> : <span className="ticker-empty">賽程即將公布</span>}</div><Link to="/schedule" aria-label="查看完整賽程"><ArrowRight size={19} /></Link></div>
    </section>

    <section className={`battle-stage scene-${scene}`}>
      <div className="container battle-inner">
        <div className="battle-heading"><div><p className="eyebrow">02 / THE BATTLEFIELD</p><h2>戰況，隨視角而變<span>.</span></h2><p>切換陣營，鎖定場上每一個關鍵時刻。</p></div>
          <div className="scene-switcher" role="group" aria-label="切換分區視角">{(['all', 'A', 'B'] as Scene[]).map(value => <button key={value} aria-pressed={scene === value} onClick={() => setScene(value)}>{scene === value && <motion.span layoutId="scene-pill" className="scene-pill" transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 35 }} />}<span>{sceneLabels[value]}</span></button>)}</div>
        </div>
        <AnimatePresence mode="wait"><motion.div key={scene} className="battle-content" initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }} transition={{ duration: .2 }}>
          <div className="standings-stage"><div className="stage-section-title"><div><p className="eyebrow">DIVISION STANDINGS</p><h3>分區戰況</h3></div><Link className="text-link" to="/teams">所有隊伍 <ArrowRight size={16} /></Link></div>
            {visibleDivisions.map(division => <div className={`standing-division division-${division}`} key={division}><div className="standing-heading"><DivisionPill division={division} /><span>W / L / T</span></div>
              {standings[division].map((row, index) => <div className="standing-row" key={row.team_id}><span className="rank">{String(index + 1).padStart(2, '0')}</span><TeamIdentity team={teams[row.team_id]} /><strong>{row.w} <i>/</i> {row.l} <i>/</i> {row.t}</strong></div>)}
            </div>)}
          </div>
          <div className="spotlight-stage"><div className="stage-section-title"><div><p className="eyebrow">PLAYER SPOTLIGHT</p><h3>王牌聚光燈</h3></div><Link className="text-link" to="/stats">完整數據 <ArrowRight size={16} /></Link></div>
            <div className="spotlight-tabs" role="group" aria-label="領先球員數據分類">{stats.map(stat => <button key={stat} aria-pressed={category === stat} onClick={() => setCategory(stat)}>{statNames[stat]} <small>{stat}</small></button>)}</div>
            {first ? <div className="podium"><div className="podium-first"><span className="podium-no">01</span><span className="podium-glow" /><Avatar player={first} /><div className="podium-first-info"><span className="eyebrow">LEAGUE LEADER / {category}</span><h4>{first.name} <small>#{first.number}</small></h4><Link to={`/teams/${first.team_id}`}>{teams[first.team_id]?.name} ↗</Link><strong>{first.stats[category]} <small>{category}</small></strong></div></div>
              <div className="podium-runners">{leaders.slice(1).map((player, index) => <div className="runner" key={player.player_id}><span className="rank">0{index + 2}</span><Avatar player={player} /><div><strong>{player.name}</strong><Link to={`/teams/${player.team_id}`}>{teams[player.team_id]?.name} · #{player.number}</Link></div><b>{player.stats[category]}</b></div>)}</div>
            </div> : <Empty>目前沒有此視角的球員數據。</Empty>}
          </div>
        </motion.div></AnimatePresence>
      </div>
    </section>

    <section className="media-stage container"><SectionHeading kicker="03 / BEYOND THE FIELD" title="場內之外，精彩持續" /><div className="media-intro"><p>跟上聯盟的每一個瞬間。</p><span>THE FFXL SOCIAL DECK ↗</span></div><InstagramFeed posts={posts} /></section>
  </>;
}
