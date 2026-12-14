import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Camera, ExternalLink, Instagram, MapPin, Shield, X, Youtube } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { date, signed, time } from './league';
import type { InstagramPost, Match, MatchDivision, Player, Standing, Team } from './types/league';

export function SafeImage({ src, alt, fallback, className = '' }: { src: string; alt: string; fallback: ReactNode; className?: string }) {
  const [failed, setFailed] = useState('');
  return <span className={`safe-image ${className}`}>
    {failed !== src && src ? <img key={src} src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} /> : fallback}
  </span>;
}

export function Crest({ team, className = '' }: { team: Team; className?: string }) {
  return <SafeImage src={team.logo_path} alt="" className={`crest division-${team.division} ${className}`} fallback={
    <span className="crest-mark" aria-hidden="true"><Shield />{team.initials}</span>
  } />;
}

export function Avatar({ player }: { player: Player }) {
  return <SafeImage src={player.photo_path} alt="" className="avatar" fallback={
    <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="16" r="7" /><path d="M7 42v-4a15 15 0 0 1 30 0v4z" /></svg>
  } />;
}

export function DivisionPill({ division }: { division: MatchDivision }) {
  return <span className={`division-pill division-${division}`}><i />{division === 'cross' ? '跨分區戰' : `${division === 'A' ? '白區' : '黑區'} / ${division}`}</span>;
}

export function SectionHeading({ kicker, title, to, action }: { kicker: string; title: string; to?: string; action?: string }) {
  return <div className="section-heading"><div><p className="eyebrow">{kicker}</p><h2>{title}</h2></div>
    {to && <Link className="text-link" to={to}>{action}<ArrowRight size={17} /></Link>}
  </div>;
}

export function PageHeading({ kicker, title, description }: { kicker: string; title: string; description: string }) {
  return <header className="page-heading"><p className="eyebrow">{kicker}</p><h1>{title}</h1><p>{description}</p></header>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

const links = [['/', '概覽'], ['/schedule', '賽程'], ['/stats', '數據'], ['/teams', '隊伍']];
function httpsOnly(value: string | undefined) {
  try { return value && new URL(value).protocol === 'https:' ? value : undefined; } catch { return undefined; }
}

const social = [
  { label: 'Instagram', Icon: Instagram, url: httpsOnly(import.meta.env.VITE_INSTAGRAM_URL) },
  { label: 'YouTube', Icon: Youtube, url: httpsOnly(import.meta.env.VITE_YOUTUBE_URL) },
];

function SocialLinks() {
  return <div className="socials">{social.map(({ label, Icon, url }) => url
    ? <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={19} /></a>
    : <span key={label} title={`${label} 官方連結待公布`} aria-label={`${label} 官方連結待公布`} role="img"><Icon size={19} /></span>)}</div>;
}

function Brand() {
  return <Link to="/" className="brand" aria-label="FFXL 全國腰旗美式足球聯盟首頁">
    <SafeImage src="./images/league-logo.png" alt="" className="brand-mark" fallback={<span aria-hidden="true">F<span>×</span></span>} />
    <span><strong>FFXL</strong><small>全國腰旗美式足球聯盟</small></span>
  </Link>;
}

export function Navbar() {
  return <header className="navbar"><div className="container nav-inner"><Brand />
    <nav aria-label="主要導覽">{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
    <SocialLinks />
  </div></header>;
}

export function Footer() {
  return <footer className="footer"><div className="container footer-inner"><Brand /><p>© {new Date().getFullYear()} FFXL｜全國腰旗美式足球聯盟</p><SocialLinks /></div></footer>;
}

function MatchTeam({ team }: { team: Team }) {
  return <Link to={`/teams/${team.id}`} className="match-team"><Crest team={team} /><strong>{team.name}</strong><DivisionPill division={team.division} /></Link>;
}

export function MatchCard({ match, teams }: { match: Match; teams: Record<string, Team> }) {
  return <article className={`match-card panel division-${match.division}`}>
    <div className="match-meta"><span>WEEK {String(match.week).padStart(2, '0')}</span><DivisionPill division={match.division} /></div>
    <div className="match-teams"><MatchTeam team={teams[match.home_id]} />
      <div className="match-score">{match.score ? <><strong>{match.score.home} : {match.score.away}</strong><small>已完賽</small></> : <><strong>VS</strong><small>未開打</small></>}</div>
      <MatchTeam team={teams[match.away_id]} /></div>
    <div className="match-meta match-bottom"><time dateTime={match.kickoff}>{date(match.kickoff)} · {time(match.kickoff)}</time><details><summary>賽事資訊</summary><span><MapPin size={14} />{match.venue}</span></details></div>
  </article>;
}

export const recordColumns = [ ['gp', '已賽 GP'], ['w', '勝 W'], ['l', '敗 L'], ['t', '和 T'], ['pf', '得分 PF'], ['pa', '失分 PA'], ['diff', '分差 DIFF'] ] as const;

export function RecordCells({ record }: { record: Omit<Standing, 'team_id'> }) {
  return <>{recordColumns.map(([key]) => <td key={key} className={key === 'diff' && record.diff !== 0 ? (record.diff > 0 ? 'positive' : 'negative') : undefined}>
    {key === 'diff' ? signed(record.diff) : record[key]}
  </td>)}</>;
}

export function TeamIdentity({ team }: { team: Team }) {
  return <Link className="table-identity" to={`/teams/${team.id}`}><Crest team={team} /><strong>{team.name}</strong></Link>;
}

function PostImage({ post, index }: { post: InstagramPost; index: number }) {
  return <SafeImage className={`post-image post-art-${index % 3}`} src={post.image_path} alt="Instagram 貼文圖片" fallback={
    <span className="post-art" aria-hidden="true"><span>FFXL / FIELD NOTES</span><Camera size={32} /><span>0{index + 1}</span></span>
  } />;
}

function IgLink({ post }: { post: InstagramPost }) {
  const url = httpsOnly(post.permalink);
  return url && <a className="text-link" href={url} target="_blank" rel="noopener noreferrer">前往 IG 查看<ExternalLink size={14} /></a>;
}

function PostDialog({ post, index, close }: { post: InstagramPost; index: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement;
    node.showModal();
    return () => { node.close(); if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  return <dialog ref={dialog} className="post-dialog" aria-labelledby="post-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-content"><div className="dialog-head"><h2 id="post-title"><Instagram size={19} /> Instagram 貼文</h2><button className="icon-button" aria-label="關閉預覽" onClick={close} autoFocus><X size={22} /></button></div>
      <PostImage post={post} index={index} /><div className="post-body"><time dateTime={post.timestamp}>{date(post.timestamp)}</time><p className="full-caption">{post.caption}</p><IgLink post={post} /></div>
    </div>
  </dialog>;
}

export function InstagramFeed({ posts }: { posts: InstagramPost[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (!posts.length) return <Empty>目前沒有可顯示的 Instagram 貼文。</Empty>;
  return <><div className="media-deck">{posts.map((post, index) => <article className="post-card" key={post.id}>
    <button className="post-preview" aria-label={`預覽第 ${index + 1} 篇貼文`} onClick={() => setActive(index)}><PostImage post={post} index={index} /></button>
    <div className="post-body"><time dateTime={post.timestamp}>{date(post.timestamp)}</time><p className="caption-preview">{post.caption || 'Instagram 圖片貼文'}</p>
      <div className="post-actions"><button className="text-link" onClick={() => setActive(index)}>站內預覽</button><IgLink post={post} /></div>
    </div>
  </article>)}</div>{active !== null && <PostDialog post={posts[active]} index={active} close={() => setActive(null)} />}</>;
}
