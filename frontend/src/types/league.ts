export type Division = 'A' | 'B';
export type MatchDivision = Division | 'cross';
export type Stat = 'TD' | 'PTS' | 'SACK' | 'INT';
export type Stats = Record<Stat, number>;

export interface Match {
  id: string;
  week: number;
  kickoff: string;
  venue: string;
  home_id: string;
  away_id: string;
  division: MatchDivision;
  score: { home: number; away: number } | null;
}

export interface Overview {
  season: string;
  location: string;
  team_count: number;
  tagline: string;
  cross_division_wins: Record<Division, number>;
  upcoming: Match[];
}

export interface InstagramPost {
  id: string;
  caption: string;
  image_path: string;
  permalink: string;
  timestamp: string;
}

export interface Player {
  player_id: string;
  name: string;
  number: number;
  position: string;
  photo_path: string;
  stats: Stats;
}

export interface Leader extends Player {
  team_id: string;
  division: Division;
}

export interface Standing {
  team_id: string;
  gp: number;
  w: number;
  l: number;
  t: number;
  pf: number;
  pa: number;
  diff: number;
}

export interface HistoricalRecord extends Omit<Standing, 'team_id'> {
  season: string;
  finish: string;
}

export interface Team {
  id: string;
  name: string;
  english: string;
  initials: string;
  division: Division;
  logo_path: string;
  roster: Player[];
  history: HistoricalRecord[];
}

export interface LeagueData {
  overview: Overview;
  ig_feed: InstagramPost[];
  schedule: Match[];
  leaders: Record<Stat, Leader[]>;
  standings: Record<Division, Standing[]>;
  teams: Team[];
}
