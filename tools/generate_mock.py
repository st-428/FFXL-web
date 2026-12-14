"""Regenerate all demo data. Do not run against a live Instagram cache."""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'frontend/public/data'
OUT.mkdir(parents=True, exist_ok=True)

teams = []
spec = [
    ('wolves', '臺北戰狼', 'Taipei Wolves', 'TW', ['林冠宇', '陳柏翰', '許睿恩']),
    ('falcons', '新北獵鷹', 'New Taipei Falcons', 'NF', ['周子翔', '吳承恩', '郭亦辰']),
    ('titans', '桃園泰坦', 'Taoyuan Titans', 'TT', ['張祐維', '謝庭安', '高士傑']),
    ('storm', '新竹雷霆', 'Hsinchu Storm', 'HS', ['王信宏', '蔡宗翰', '羅宇凡']),
    ('sharks', '高雄狂鯊', 'Kaohsiung Sharks', 'KS', ['黃柏勳', '林禹嘉', '蘇冠廷']),
    ('bears', '臺中黑熊', 'Taichung Bears', 'TB', ['劉奕廷', '陳奕凱', '賴品睿']),
    ('vortex', '臺南旋風', 'Tainan Vortex', 'TV', ['楊智淵', '鄭家豪', '洪聖傑']),
    ('fire', '屏東烈焰', 'Pingtung Fire', 'PF', ['李昱翔', '許博鈞', '邱冠霖']),
]
for i, (team_id, name, english, initials, names) in enumerate(spec):
    roster = []
    for j, player_name in enumerate(names):
        pid = f'{team_id}-{j+1:02}'
        td = (i * 2 + j * 3 + 3) % 5 if j != 2 else i % 2
        roster.append(dict(player_id=pid, name=player_name, number=[7, 11, 24][j],
                           position=['QB', 'WR', 'DB'][j], photo_path=f'./images/players/{pid}.png',
                           stats=dict(TD=td, PTS=td*6+(i+j)%3, SACK=(i+j*4)%5 if j == 2 else 0,
                                      INT=(i*3+j)%5 if j == 2 else i%2)))
    history = []
    for year in (2026, 2025):
        w = (year + i * 3) % 7
        pf, pa = 100 + w*16, 190 - w*10
        history.append(dict(season=f'{year} 春季聯賽', gp=8, w=w, l=8-w, t=0, pf=pf, pa=pa,
                            diff=pf-pa, finish='季後賽' if w >= 5 else '例行賽'))
    teams.append(dict(id=team_id, name=name, english=english, initials=initials, division='A' if i < 4 else 'B',
                      logo_path=f'./images/teams/{team_id}.png', roster=roster, history=history))

schedule = []
rows = [
    ('2026-11-21', [(0, 1, 26, 18), (2, 3, 12, 20), (4, 5, 34, 20), (6, 7, 14, 14)]),
    ('2026-11-28', [(0, 2, 32, 12), (1, 3, 24, 21), (4, 6, 28, 6), (5, 7, 20, 13)]),
    ('2026-12-05', [(0, 4, 28, 21), (1, 5, 18, 25), (2, 6, 20, 13), (3, 7, 26, 19)]),
    ('2027-01-09', [(0, 3), (4, 7), (1, 2), (5, 6)]),
    ('2027-01-16', [(0, 5), (1, 4), (2, 7), (3, 6)]),
    ('2027-01-23', [(0, 6), (1, 7), (2, 4), (3, 5)]),
    ('2027-01-30', [(0, 7), (1, 6), (2, 5), (3, 4)]),
]
table = {t['id']: dict(team_id=t['id'], gp=0, w=0, l=0, t=0, pf=0, pa=0, diff=0) for t in teams}
cross = {'A': 0, 'B': 0}
for week, (day, games) in enumerate(rows, 1):
    for slot, (a, b, *result) in enumerate(games, 1):
        home, away = teams[a], teams[b]
        division = home['division'] if home['division'] == away['division'] else 'cross'
        score = dict(zip(('home', 'away'), result)) if result else None
        schedule.append(dict(id=f'w{week}-g{slot}', week=week, kickoff=f'{day}T{8+slot*2:02}:00:00+08:00',
                             venue='大佳河濱運動公園' if week % 2 == 0 else '迎風河濱運動公園',
                             home_id=home['id'], away_id=away['id'], division=division, score=score))
        if result:
            x, y = result
            for team, pf, pa in ((home, x, y), (away, y, x)):
                r = table[team['id']]
                r['gp'] += 1
                r['w' if pf > pa else 'l' if pf < pa else 't'] += 1
                r['pf'] += pf
                r['pa'] += pa
                r['diff'] += pf - pa
            if division == 'cross' and x != y:
                cross[(home if x > y else away)['division']] += 1

standings = {d: sorted((table[t['id']] for t in teams if t['division'] == d),
                       key=lambda r: (-(r['w'] + r['t']/2)/max(1, r['gp']), -r['diff'], r['team_id'])) for d in 'AB'}
players = [dict(**p, team_id=t['id'], division=t['division']) for t in teams for p in t['roster']]
leaders = {stat: sorted(players, key=lambda p: (-p['stats'][stat], p['player_id']))
                for stat in ('TD', 'PTS', 'SACK', 'INT')}
overview = dict(season='2026–27 冬季聯賽', location='臺北・河濱足球場', team_count=len(teams),
                tagline='兩大分區，一座冠軍。', cross_division_wins=cross,
                upcoming=[m for m in schedule if m['score'] is None][:3])
posts = [
    ('mock-03', '跨區戰報｜臺北戰狼拿下關鍵勝利！第三週賽程見證兩大分區的正面交鋒。下一輪，場邊見。', '2026-12-07'),
    ('mock-02', '焦點球員｜從開球到終場，每一碼都算數。來看本季四大數據榜的最新變化。', '2026-11-30'),
    ('mock-01', '開季集結｜八支球隊、兩大分區，冬季聯賽正式開打。帶上你的應援，一起站上場邊。', '2026-11-20'),
]
ig_feed = [dict(id=id_, caption=caption, image_path=f'./images/ig/{id_}.png',
                permalink='https://www.instagram.com/', timestamp=f'{day}T18:00:00+08:00') for id_, caption, day in posts]

for key in ('overview', 'ig_feed', 'schedule', 'leaders', 'standings', 'teams'):
    (OUT / f'{key}.json').write_text(json.dumps(globals()[key], ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
