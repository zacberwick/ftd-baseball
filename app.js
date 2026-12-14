const POS = ['','P','C','1B','2B','3B','SS','LF','CF','RF','DH'];
const BATS = ['','Right','Left','Switch'], THROWS = ['','Right','Left'];
const app = document.getElementById('app');
const cache = {};
const load = n => cache[n] || (cache[n] = fetch(`data/${n}.json`).then(r => { if (!r.ok) throw new Error(n); return r.json(); }));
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
const pl = (id, name, hof) => `<a href="#/player/${id}">${esc(name)}</a>${hof ? ' ★' : ''}`;
const inn = o => `${Math.floor(o / 3)}.${o % 3}`;
const pct = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';

// columns: [heading, leftAligned]; rows: [[html, sortValue?]]
function table(cols, rows) {
  return `<div class="scroll"><table class="sortable"><thead><tr>${cols.map(c => `<th class="${c[1] ? 'l' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${r.map((v, i) => {
      const [h, s] = Array.isArray(v) ? v : [v, v];
      return `<td class="${cols[i][1] ? 'l' : ''}" data-s="${esc(s)}">${h}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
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

const standings = () => `<div class="grid">${C.standings.map(d => `<section><h3>${esc(d.league)} · ${esc(d.div)}</h3>${
  table([['Team', 1], ['W'], ['L'], ['Pct'], ['GB'], ['Strk']], d.rows.map(([id, w, l, gb, st]) =>
    [[teamLink(id), teamName(id)], w, l, pct(w, l), [gb ? gb : '—', gb], [st ? (st > 0 ? 'W' : 'L') + Math.abs(st) : '—', st]]))}</section>`).join('')}</div>`;

const teamChips = () => `<div class="chips">${C.orgs.map(id => [id, C.teams[id]]).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([id, t]) =>
  `<a class="chip" style="background:${esc(t[4])};color:${ink(t[4])}" href="#/team/${id}">${esc(t[0])}</a>`).join('')}</div>`;

const playerList = list => table([['Player', 1], ['Pos'], ['From'], ['To'], ['Status', 1]], list.map(p =>
  [[pl(p[0], p[1], p[5]), p[1]], POS[p[2]] || '', p[3] || '—', p[4] || '—', p[6] ? 'Active' : 'Retired']));

const pages = {
  '': async () => `<h1>${esc(C.league)} · ${C.season}</h1><p class="muted">League date: ${esc(C.date)}</p><h2>Teams</h2>${teamChips()}<h2>Standings</h2>${standings()}`,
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
          [[pl(p[0], p[1]), p[1]], [POS[p[2]], p[2]], p[3], (BATS[p[4]] || '')[0] || '', (THROWS[p[5]] || '')[0] || '']))).join('');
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
      [y, [teamLink(t, true), teamName(t)], [POS[pos], pos], g, gs, [inn(outs), outs], tc, po, a, e, dp,
       tc ? ((po + a) / tc).toFixed(3).replace(/^0/, '') : '—', pos === 2 ? pb : '—', pos === 2 ? sba : '—', pos === 2 ? rto : '—']);
    return `<h1>${esc(p.n)}${p.hof ? ' ★' : ''}</h1>${p.nick ? `<p class="muted">“${esc(p.nick)}”</p>` : ''}${p.hof ? '<p><b>Hall of Fame</b></p>' : ''}${
      facts.filter(Boolean).map(x => `<div>${x}</div>`).join('')}<h2>Fielding</h2>${rows.length ? table(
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
