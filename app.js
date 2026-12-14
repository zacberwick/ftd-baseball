const POS = ['','P','C','1B','2B','3B','SS','LF','CF','RF','DH'];
const BATS = ['','Right','Left','Switch'], THROWS = ['','Right','Left'];
const AWARD = {4:'Pitcher of the Year', 5:'Most Valuable Player', 6:'Rookie of the Year', 7:'Gold Glove', 9:'All-Star', 11:'Silver Slugger',
  13:'Reliever of the Year', 14:'World Series champion', 15:'Postseason series MVP', 1:'Pitcher of the Month', 2:'Batter of the Month', 3:'Rookie of the Month', 0:'Player of the Week'};
// for series MVPs the position field is the round: 0 = World Series, 1 = League Championship Series
const awardName = (id, pos) => id === 15 && pos < 2 ? ['World Series MVP', 'League Championship Series MVP'][pos] : AWARD[id];
const app = document.getElementById('app');
const cache = {};
const load = n => cache[n] || (cache[n] = fetch(`${n}.json`).then(r => { if (!r.ok) throw new Error(n); return r.json(); }));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let C;
// black or white, whichever reads better on the team colour
const ink = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150 ? '#111' : '#fff'; };

const teamName = id => C.teams[id] ? C.teams[id][0] : '—';
const teamLink = (id, short) => {
  const t = C.teams[id];
  if (!t) return '—';
  const target = t[2] === 1 ? id : t[3];
  const label = esc(short ? t[1] : t[0]);
  return C.orgs.includes(Number(target)) ? `<a href="#/team/${target}">${label}</a>` : label;
};
const teamThen = (id, year) => {
  const old = C.oldnames[`${id}-${year}`];
  if (!old) return [teamLink(id, true), teamName(id)];
  return [C.orgs.includes(id) ? `<a href="#/team/${id}" title="${esc(old[1])}">${esc(old[0])}</a>` : esc(old[0]), old[1]];
};
const post = (made, won) => won ? '🏆 Champions' : made ? 'Playoffs' : '';
const yearPicker = (page, years, y) => `<p><select onchange="location.hash='#/${page}/'+this.value" aria-label="Year">${
  years.map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select></p>`;
function honors(list) {
  const groups = {};
  list.forEach(([id, year, finish, pos]) => {
    if ([4, 5, 6, 13].includes(id) && finish !== 1) return;
    (groups[awardName(id, pos)] = groups[awardName(id, pos)] || []).push(year);
  });
  const order = Object.values(AWARD);
  const rank = n => { const i = order.indexOf(n); return i < 0 ? order.indexOf(AWARD[15]) : i; };
  return Object.keys(groups).sort((a, b) => rank(a) - rank(b)).map(n =>
    [[esc(n), n], groups[n].length, [[...new Set(groups[n])].join(', '), groups[n][0]]]);
}
// logo image files sit next to the site; a team without one just shows its name
const logo = id => C.teams[id] && C.teams[id][6] ? `<img class="logo" src="${esc(encodeURIComponent(C.teams[id][6]))}" alt="" onerror="this.remove()">` : '';
const pl = (id, name, hof) => `<a href="#/player/${id}">${esc(name)}</a>${hof ? ' ★' : ''}`;
const inn = o => `${Math.floor(o / 3)}.${o % 3}`;
const pct = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';

const rate = (n, d) => d ? (n / d).toFixed(3).replace(/^0/, '') : '—';
// batting rows: year, team, g, pa, ab, r, h, 2b, 3b, hr, rbi, sb, cs, bb, so, hbp, sf, war
function batting(list) {
  const stats = ([g, pa, ab, r, h, d, t, hr, rbi, sb, cs, bb, k, hp, sf, war]) => {
    const on = ab + bb + hp + sf, tb = h + d + 2 * t + 3 * hr;
    const ops = on && ab ? (h + bb + hp) / on + tb / ab : null;
    return [g, pa, ab, r, h, d, t, hr, rbi, sb, cs, bb, k, rate(h, ab), rate(h + bb + hp, on), rate(tb, ab), ops === null ? '—' : rate(ops, 1), war.toFixed(1)];
  };
  const totals = list.reduce((sum, row) => row.slice(2).map((v, i) => v + (sum[i] || 0)), []);
  return table(['Year', 'Tm', 'G', 'PA', 'AB', 'R', 'H', '2B', '3B', 'HR', 'RBI', 'SB', 'CS', 'BB', 'SO', 'AVG', 'OBP', 'SLG', 'OPS', 'WAR'].map(h => [h, h === 'Tm']),
    list.map(([y, t, ...v]) => [y, teamThen(t, y), ...stats(v)]), ['Career', '', ...stats(totals)]);
}
const dec = v => v === null ? '—' : v.toFixed(2);
// pitching rows: year, team, g, gs, w, l, sv, cg, sho, outs, h, r, er, hr, bb, so, hbp, war
function pitching(list) {
  const stats = ([g, gs, w, l, s, cg, sho, outs, h, r, er, hr, bb, k, hp, war]) => [w, l, dec(outs ? er * 27 / outs : null), g, gs, cg, sho, s,
    inn(outs), h, r, er, hr, bb, k, hp, dec(outs ? (bb + h) * 3 / outs : null), dec(outs ? k * 27 / outs : null), war.toFixed(1)];
  const totals = list.reduce((sum, row) => row.slice(2).map((v, i) => v + (sum[i] || 0)), []);
  return table(['Year', 'Tm', 'W', 'L', 'ERA', 'G', 'GS', 'CG', 'SHO', 'SV', 'IP', 'H', 'R', 'ER', 'HR', 'BB', 'SO', 'HBP', 'WHIP', 'K/9', 'WAR'].map(h => [h, h === 'Tm']),
    list.map(([y, t, ...v]) => [y, teamThen(t, y), ...stats(v)]), ['Career', '', ...stats(totals)]);
}
const PSTAT = {war:['WAR', 'WAR'], w:['Wins', 'W'], era:['Earned run average', 'ERA'], k:['Strikeouts', 'SO'], s:['Saves', 'SV'], outs:['Innings pitched', 'IP'],
  whip:['WHIP', 'WHIP'], k9:['Strikeouts per 9', 'K/9'], sho:['Shutouts', 'SHO'], cg:['Complete games', 'CG']};
const pValue = (k, v) => ['era', 'whip', 'k9'].includes(k) ? v.toFixed(2) : k === 'war' ? v.toFixed(1) : k === 'outs' ? inn(v) : v;
const leaderTabs = on => `<p class="chips">${[['leaders', 'Batting'], ['pitching', 'Pitching']].map(([p, label]) => p === on ? `<b>${label}</b>` : `<a href="#/${p}">${label}</a>`).join('')}</p>`;
const STAT = {war:'WAR', avg:'Batting average', obp:'On-base percentage', slg:'Slugging', ops:'OPS', hr:'Home runs', rbi:'RBI', r:'Runs', h:'Hits', sb:'Stolen bases', bb:'Walks'};
const statValue = (k, v) => ['avg', 'obp', 'slg', 'ops'].includes(k) ? rate(v, 1) : k === 'war' ? v.toFixed(1) : v;

// columns: [heading, leftAligned]; rows: [[html, sortValue?]]; foot: a totals row that does not sort
function table(cols, rows, foot) {
  return `<div class="scroll"><table class="sortable"><thead><tr>${cols.map(c => `<th class="${c[1] ? 'l' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${r.map((v, i) => {
      const [h, s] = Array.isArray(v) ? v : [v, v];
      return `<td class="${cols[i][1] ? 'l' : ''}" data-s="${esc(s)}">${h}</td>`;
    }).join('')}</tr>`).join('')}</tbody>${
    foot ? `<tfoot><tr>${foot.map((v, i) => `<td class="${cols[i][1] ? 'l' : ''}">${v}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
app.addEventListener('click', e => {
  const th = e.target.closest('.sortable th');
  if (!th) return;
  const body = th.closest('table').tBodies[0], i = th.cellIndex;
  const dir = th.dataset.dir === 'd' ? 1 : -1;
  th.dataset.dir = dir === -1 ? 'd' : 'a';
  [...body.rows].sort((a, b) => {
    const x = a.cells[i].dataset.s, y = b.cells[i].dataset.s;
    const n = x - y;
    return dir * (Number.isNaN(n) ? x.localeCompare(y) : n);
  }).forEach(r => body.appendChild(r));
});

// one column per league, divisions stacked inside it
const byLeague = groups => `<div class="leagues">${Object.entries(groups).map(([name, sections]) =>
  `<div><h2>${esc(name)}</h2>${sections.join('')}</div>`).join('')}</div>`;
const standings = () => byLeague(C.standings.reduce((out, d) => {
  (out[d.league] = out[d.league] || []).push(`<section><h3>${esc(d.div)}</h3>${
  table([['Team', 1], ['W'], ['L'], ['Pct'], ['GB'], ['Strk']], d.rows.map(([id, w, l, gb, st]) =>
    [[logo(id) + teamLink(id), teamName(id)], w, l, pct(w, l), [gb ? gb : '—', gb], [st ? (st > 0 ? 'W' : 'L') + Math.abs(st) : '—', st]]))}</section>`);
  return out;
}, {}));

const teamChips = () => `<div class="chips">${C.orgs.map(id => [id, C.teams[id]]).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([id, t]) =>
  `<a class="chip" style="background:${esc(t[4])};color:${ink(t[4])}" href="#/team/${id}">${esc(t[0])}</a>`).join('')}</div>`;

const playerList = list => table([['Player', 1], ['Pos'], ['From'], ['To'], ['Status', 1]], list.map(p =>
  [[pl(p[0], p[1], p[5]), p[1]], POS[p[2]] || '', p[3] || '—', p[4] || '—', p[6] ? 'Active' : 'Retired']));

const pages = {
  '': async () => `<h1>${esc(C.league)} · ${C.season}</h1><p class="muted">League date: ${esc(C.date)}</p><h2>Teams</h2>${teamChips()}${standings()}`,
  teams: async () => `<h1>Teams</h1>${teamChips()}`,
  standings: async () => `<h1>${C.season} Standings</h1>${standings()}`,
  team: async id => {
    const t = C.teams[id], r = (await load('rosters'))[id] || [];
    if (!t) return '<h1>Team not found</h1>';
    const levels = {};
    r.forEach(p => (levels[p[6]] = levels[p[6]] || []).push(p));
    const order = Object.keys(levels).sort((a, b) => ((C.teams[a] || [0,0,99])[2]) - ((C.teams[b] || [0,0,99])[2]));
    return `<div class="banner" style="background:${esc(t[4])};color:${ink(t[4])}"><h1>${esc(t[0])}</h1></div>` + order.map(k =>
      `<h2>${C.teams[k] ? esc(teamName(k)) : 'Unassigned'}</h2>` + table([['Player', 1], ['Pos'], ['Age'], ['B'], ['T']],
        levels[k].sort((a, b) => a[2] - b[2] || a[1].localeCompare(b[1])).map(p =>
          [[pl(p[0], p[1]), p[1]], [POS[p[2]], p[2]], p[3], (BATS[p[4]] || '')[0] || '', (THROWS[p[5]] || '')[0] || '']))).join('') +
      '<h2>Franchise history</h2>' + table([['Year'], ['Team', 1], ['W'], ['L'], ['Pct'], ['GB'], ['Finish'], ['Postseason', 1]],
        ((await load('franchises'))[id] || []).slice().reverse().map(([y, n, w, l, gb, pos, made, won]) =>
          [[`<a href="#/seasons/${y}">${y}</a>`, y], esc(n), w, l, pct(w, l), [gb || '—', gb], pos || '—', post(made, won)]));
  },
  player: async id => {
    const p = (await load('p' + (id % C.shards)))[id];
    if (!p) return '<h1>Player not found</h1>';
    const facts = [
      `<b>Position:</b> ${POS[p.pos] || '—'} · <b>Bats:</b> ${BATS[p.b] || '—'} · <b>Throws:</b> ${THROWS[p.t] || '—'}`,
      `<b>Born:</b> ${esc(p.dob)} · ${p.ht} cm, ${p.wt} lb`,
      p.ret ? '<b>Retired</b>' : `<b>Age:</b> ${p.age} · <b>Team:</b> ${p.team ? teamLink(p.team) : 'Free agent'}${p.org && p.team !== p.org ? ` (${teamLink(p.org)} organization)` : ''}`,
      p.draft ? `<b>Drafted:</b> ${p.draft[0]}, round ${p.draft[1]}, pick ${p.draft[2]} overall by ${teamLink(p.draft[3])}` : ''];
    const rows = p.f.map(([y, t, pos, g, gs, outs, tc, po, a, e, dp, pb, sba, rto]) =>
      [y, teamThen(t, y), [POS[pos], pos], g, gs, [inn(outs), outs], tc, po, a, e, dp,
       tc ? ((po + a) / tc).toFixed(3).replace(/^0/, '') : '—', pos === 2 ? pb : '—', pos === 2 ? sba : '—', pos === 2 ? rto : '—']);
    return `<h1>${esc(p.n)}${p.hof ? ' ★' : ''}</h1>${p.nick ? `<p class="muted">“${esc(p.nick)}”</p>` : ''}${p.hof ? '<p><b>Hall of Fame</b></p>' : ''}${
      facts.filter(Boolean).map(x => `<div>${x}</div>`).join('')}${
      honors(p.a).length ? '<h2>Awards and honors</h2>' + table([['Award', 1], ['Times'], ['Years', 1]], honors(p.a)).replace('<table class="sortable">', '<table class="sortable wrap">') : ''}${(() => {
      const hit = (p.bat.length ? '<h2>Batting</h2>' + batting(p.bat) : '') + (p.batp.length ? '<h2>Postseason batting</h2>' + batting(p.batp) : '');
      const arm = (p.pit.length ? '<h2>Pitching</h2>' + pitching(p.pit) : '') + (p.pitp.length ? '<h2>Postseason pitching</h2>' + pitching(p.pitp) : '');
      return p.pos === 1 ? arm + hit : hit + arm;
    })()}<h2>Fielding</h2>${rows.length ? table(
      [['Year'], ['Tm', 1], ['Pos', 1], ['G'], ['GS'], ['Inn'], ['TC'], ['PO'], ['A'], ['E'], ['DP'], ['Fld%'], ['PB'], ['SB'], ['CS']], rows)
      : '<p class="muted">No major-league appearances yet.</p>'}`;
  },
  players: async letter => {
    const all = await load('index'), L = (letter || 'A').toUpperCase();
    const last = n => n.slice(n.indexOf(' ') + 1);
    const list = all.filter(p => last(p[1]).toUpperCase().startsWith(L)).sort((a, b) => last(a[1]).localeCompare(last(b[1])));
    return `<h1>Players: ${esc(L)}</h1><p class="chips">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => `<a href="#/players/${c}">${c}</a>`).join('')}</p>${playerList(list)}`;
  },
  search: async q => {
    const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const term = fold(decodeURIComponent(q || ''));
    const hits = (await load('index')).filter(p => fold(p[1]).includes(term));
    return `<h1>Search results</h1><p class="muted">${hits.length} players${hits.length > 300 ? ', showing the first 300' : ''}</p>${playerList(hits.slice(0, 300))}`;
  },
  hof: async () => `<h1>Hall of Fame</h1>${playerList((await load('index')).filter(p => p[5] && p[3]))}`,
  seasons: async year => {
    const all = await load('seasons'), years = Object.keys(all).sort((a, b) => b - a);
    const y = all[year] ? year : years[0], groups = all[y], keys = Object.keys(groups).sort();
    const champ = Object.values(groups).flat().find(r => r[7]);
    const leagues = {};
    keys.forEach(k => {
      const [sl, d] = k.split('-').map(Number);
      const n = keys.filter(x => x.startsWith(sl + '-')).length;
      const div = n === 2 ? ['East', 'West'] : n === 3 ? ['East', 'Central', 'West'] : n === 4 ? ['East', 'North', 'South', 'West'] : [''];
      const name = y < 1901 ? 'League standings' : ['American League', 'National League'][sl];
      (leagues[name] = leagues[name] || []).push(`<section>${div[d] ? `<h3>${div[d]}</h3>` : ''}${table([['Team', 1], ['W'], ['L'], ['Pct'], ['GB'], ['', 1]],
        groups[k].map(([id, full, w, l, gb, pos, made, won]) =>
          [[C.orgs.includes(id) ? `<a href="#/team/${id}">${esc(full)}</a>` : esc(full), full], w, l, pct(w, l), [gb || '—', gb], post(made, won)]))}</section>`);
    });
    return `<h1>${y} Season</h1>${yearPicker('seasons', years, y)}${champ ? `<p><b>Champions:</b> ${esc(champ[1])}</p>` : ''}<p><a href="#/awards/${y}">${y} awards</a></p>${byLeague(leagues)}`;
  },
  awards: async year => {
    const all = await load('awards'), years = Object.keys(all).sort((a, b) => b - a);
    const y = all[year] ? year : years[0];
    const rows = list => list.map(([id, sl, pos, pid, n, t]) => {
      const lg = id === 15 && pos === 0 ? '' : ['AL', 'NL'][sl] || '';
      return [[esc(awardName(id, pos)), awardName(id, pos)], lg, [pl(pid, n), n], id === 7 || id === 11 ? POS[pos] || '' : '', teamThen(t, y)];
    });
    const cols = [['Award', 1], ['Lg', 1], ['Player', 1], ['Pos', 1], ['Team', 1]];
    const block = (title, ids) => {
      const list = all[y].filter(r => ids.includes(r[0])).sort((a, b) => ids.indexOf(a[0]) - ids.indexOf(b[0]));
      return list.length ? `<h2>${title}</h2>${table(cols, rows(list))}` : '';
    };
    return `<h1>${y} Awards</h1>${yearPicker('awards', years, y)}${block('Major awards', [5, 4, 6, 13, 15])}${block('Gold Glove', [7])}${block('Silver Slugger', [11])}${block('All-Stars', [9])}`;
  },
  leaders: async which => {
    const all = await load('leaders'), years = Object.keys(all.years).sort((a, b) => b - a);
    const y = all.years[which] ? which : 'career', data = y === 'career' ? all.career : all.years[y];
    const note = y === 'career' ? 'Rate stats need 3,000 plate appearances.' : 'Rate stats need 3.1 plate appearances per scheduled game.';
    return `<h1>${y === 'career' ? 'Career' : y} Batting Leaders</h1>${leaderTabs('leaders')}${yearPicker('leaders', ['career', ...years], y)}<p class="muted">Regular season, both leagues combined. ${note}</p><div class="cards">${
      Object.keys(STAT).map(k => `<section><h3>${STAT[k]}</h3>${table([['#'], ['Player', 1], [k === 'war' ? 'WAR' : k.toUpperCase()]],
        data[k].map(([id, n, v], i) => [i + 1, [pl(id, n), n], [statValue(k, v), v]]))}</section>`).join('')}</div>`;
  },
  pitching: async which => {
    const all = await load('pleaders'), years = Object.keys(all.years).sort((a, b) => b - a);
    const y = all.years[which] ? which : 'career', data = y === 'career' ? all.career : all.years[y];
    const note = y === 'career' ? 'Rate stats need 1,500 innings.' : 'Rate stats need one inning per scheduled game.';
    return `<h1>${y === 'career' ? 'Career' : y} Pitching Leaders</h1>${leaderTabs('pitching')}${yearPicker('pitching', ['career', ...years], y)}<p class="muted">Regular season, both leagues combined. ${note}</p><div class="cards">${
      Object.keys(PSTAT).map(k => `<section><h3>${PSTAT[k][0]}</h3>${table([['#'], ['Player', 1], [PSTAT[k][1]]],
        data[k].map(([id, n, v], i) => [i + 1, [pl(id, n), n], [pValue(k, v), v]]))}</section>`).join('')}</div>`;
  },
  drafts: async year => {
    const d = await load('drafts'), years = Object.keys(d).sort((a, b) => b - a);
    const y = d[year] ? year : years[0];
    return `<h1>${y} Draft</h1><p><select onchange="location.hash='#/drafts/'+this.value" aria-label="Draft year">${
      years.map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select></p><p class="muted">Lists drafted players who reached the majors or are still in an organization.</p>${
      table([['Pick'], ['Rd'], ['Team', 1], ['Player', 1], ['Pos', 1]], d[y].map(([ov, r, t, id, n, pos]) =>
        [ov, r, [teamLink(t), teamName(t)], [pl(id, n), n], POS[pos] || '']))}`;
  },
};

async function route() {
  const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  try {
    C = C || await load('core');
    app.innerHTML = await (pages[name] || pages[''])(arg);
  } catch (e) {
    app.innerHTML = '<p>Could not load the data. The site has to be served from a web server (such as GitHub Pages), not opened as a local file.</p>';
    console.error(e);
  }
  scrollTo(0, 0);
}
document.getElementById('search').addEventListener('submit', e => {
  e.preventDefault();
  const q = document.getElementById('q').value.trim();
  if (q) location.hash = '#/search/' + encodeURIComponent(q);
});
addEventListener('hashchange', route);
route();
