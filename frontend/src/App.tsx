import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Empty, Footer, Navbar } from './components';
import { loadLeague } from './league';
import Overview from './Overview';
import { NotFound, SchedulePage, StatsPage, TeamPage, TeamsPage } from './pages';
import type { LeagueData } from './types/league';

export default function App() {
  const [data, setData] = useState<LeagueData>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const location = useLocation();
  const { pathname } = location;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    loadLeague().then(value => { if (active) setData(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const labels: Record<string, string> = { '/schedule': '詳細賽程', '/stats': '詳細數據', '/teams': '隊伍與歷史戰績' };
    const page = labels[pathname] ?? (pathname.startsWith('/teams/') ? '隊伍戰績' : '');
    document.title = `${page ? `${page}｜` : ''}FFXL 全國腰旗美式足球聯盟`;
  }, [pathname]);

  const teams = Object.fromEntries(data?.teams.map(team => [team.id, team]) ?? []);
  return <><Navbar /><main id="main-content">
    {data ? <AnimatePresence mode="wait" initial={false}><motion.div className="route-scene" key={pathname}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 1.01, filter: 'blur(6px)' }}
      transition={{ duration: reducedMotion ? 0.12 : 0.32, ease: 'easeInOut' }}>
      <Routes location={location}>
      <Route path="/" element={<Overview data={data} teams={teams} />} />
      <Route path="/schedule" element={<SchedulePage data={data} teams={teams} />} />
      <Route path="/stats" element={<StatsPage data={data} teams={teams} />} />
      <Route path="/teams" element={<TeamsPage data={data} />} />
      <Route path="/teams/:teamId" element={<TeamPage data={data} teams={teams} />} />
      <Route path="*" element={<NotFound />} />
    </Routes></motion.div></AnimatePresence> : <div className="container page-content">{error ? <div role="alert"><Empty>無法載入聯盟資料，請稍後再試。</Empty><button className="primary-button" onClick={() => { setError(false); setAttempt(value => value + 1); }}>重新載入</button></div>
      : <div role="status"><Empty>正在載入聯盟資料…</Empty></div>}</div>}
  </main><Footer /></>;
}
