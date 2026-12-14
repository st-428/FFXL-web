import type { Division, LeagueData, Match, Stat } from './types/league';

export const divisions: Division[] = ['A', 'B'];
export const stats: Stat[] = ['TD', 'PTS', 'SACK', 'INT'];
export const statNames: Record<Stat, string> = { TD: '達陣', PTS: '得分', SACK: '擒殺', INT: '抄截' };

const dateFormat = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const date = (value: string) => dateFormat.format(new Date(value));
export const time = (value: string) => timeFormat.format(new Date(value));
export const byKickoff = (a: Match, b: Match) => Date.parse(a.kickoff) - Date.parse(b.kickoff);
export const signed = (number: number) => number > 0 ? `+${number}` : String(number);

async function get<K extends keyof LeagueData>(key: K): Promise<LeagueData[K]> {
  const response = await fetch(`./data/${key}.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${key}: ${response.status}`);
  return response.json();
}

export async function loadLeague(): Promise<LeagueData> {
  const [overview, ig_feed, schedule, leaders, standings, teams] = await Promise.all([
    get('overview'), get('ig_feed').catch(() => []), get('schedule'), get('leaders'), get('standings'), get('teams'),
  ]);
  return { overview, ig_feed, schedule, leaders, standings, teams };
}
