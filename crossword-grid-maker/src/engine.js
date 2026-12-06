const CW = (() => {
  // ---------- parsing ----------
  // Answers are separated by spaces, commas, semicolons or new lines.
  // Multi-word answers go in double quotes: "ICE CREAM" -> (3,5). Hyphens kept: SELF-RAISING -> (4-7).
  // A line with "=" is one answer plus its clue:  "ICE CREAM" = Cold dessert (quotes optional there).
  function parse(text) {
    const words = [], errors = [], seen = new Set();
    const add = (rawIn, clue) => {
      const raw = rawIn.trim().replace(/\s+/g, ' ');
      if (!raw) return;
      const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      let letters = '', cur = 0;
      const segs = [], seps = [], breaks = [];
      for (const ch of norm) {
        if (ch >= 'A' && ch <= 'Z') { letters += ch; cur++; }
        else if ((ch === ' ' || ch === '-') && cur) {
          segs.push(cur); seps.push(ch === ' ' ? ',' : '-');
          breaks.push({ at: letters.length - 1, t: ch === ' ' ? 's' : 'h' });
          cur = 0;
        }
      }
      if (cur) segs.push(cur);
      seps.length = Math.max(0, segs.length - 1);
      breaks.length = Math.max(0, segs.length - 1);
      if (letters.length < 2) { errors.push(`“${raw}” is too short (answers need at least 2 letters)`); return; }
      if (seen.has(letters)) { errors.push(`“${raw}” appears more than once, so it was only used once`); return; }
      seen.add(letters);
      const enumeration = segs.map((n, i) => n + (seps[i] || '')).join('');
      const multi = segs.length > 1, spaced = breaks.some(b => b.t === 's');
      const up = raw.toUpperCase();
      words.push({ id: words.length, raw: up, display: spaced ? `“${up}”` : up, letters, enumeration, breaks, multi, clue: (clue || '').trim() });
    };
    for (const line of String(text).split(/\r?\n/)) {
      const eq = line.indexOf('=');
      if (eq >= 0) {
        add(line.slice(0, eq).trim().replace(/^["“]|["”]$/g, ''), line.slice(eq + 1));
        continue;
      }
      const re = /"([^"]*)"|“([^”]*)”|([^\s,;"“”]+)/g;
      let m;
      while ((m = re.exec(line))) add(m[1] ?? m[2] ?? m[3], '');
    }
    return { words, errors };
  }
  // writes the list back out one answer per line, with " = clue" where there is one
  function serialise(words) {
    return words.map(w => (w.breaks.some(b => b.t === 's') ? `"${w.raw}"` : w.raw) + (w.clue ? ' = ' + w.clue : '')).join('\n');
  }

  // ---------- symmetry ----------
  const MODES = { none: ['i'], rot: ['i', 'r'], lr: ['i', 'm'], tb: ['i', 't'], both: ['i', 'm', 't', 'r'] };
  const MODE_NAMES = { none: 'no symmetry', rot: 'rotational symmetry', lr: 'mirror symmetry (left–right)', tb: 'mirror symmetry (top–bottom)', both: 'mirror symmetry in both planes' };
  function tf(s, t, N) {
    let { r, c, d, L } = s;
    if (t === 'm' || t === 'r') c = d === 0 ? N - c - L : N - 1 - c;
    if (t === 't' || t === 'r') r = d === 0 ? N - 1 - r : N - r - L;
    return { r, c, d, L };
  }
  function orbit(s, tfs, N) {
    const out = [], keys = new Set();
    for (const t of tfs) {
      const o = tf(s, t, N), k = o.r + ',' + o.c + ',' + o.d;
      if (!keys.has(k)) { keys.add(k); out.push(o); }
    }
    return out;
  }

  // ---------- grid state ----------
  function mk(N) { return { N, g: new Array(N * N).fill(null), h: new Uint8Array(N * N), v: new Uint8Array(N * N), pl: [] }; }
  // returns number of crossings, or -1 if it does not fit
  function canPlace(st, w, r, c, d) {
    const N = st.N, L = w.length, dr = d, dc = 1 - d;
    const er = r + dr * (L - 1), ec = c + dc * (L - 1);
    if (r < 0 || c < 0 || er >= N || ec >= N) return -1;
    const br = r - dr, bc = c - dc;
    if (br >= 0 && bc >= 0 && st.g[br * N + bc]) return -1;
    const ar = er + dr, ac = ec + dc;
    if (ar < N && ac < N && st.g[ar * N + ac]) return -1;
    let x = 0;
    for (let i = 0; i < L; i++) {
      const rr = r + dr * i, cc = c + dc * i, k = rr * N + cc, ch = st.g[k];
      if (ch) {
        if (ch !== w[i] || (d ? st.v[k] : st.h[k])) return -1;
        x++;
      } else if (d === 0) {
        if ((rr > 0 && st.g[k - N]) || (rr < N - 1 && st.g[k + N])) return -1;
      } else {
        if ((cc > 0 && st.g[k - 1]) || (cc < N - 1 && st.g[k + 1])) return -1;
      }
    }
    return x === L ? -1 : x;
  }
  function place(st, word, r, c, d) {
    const N = st.N, w = word.letters, nw = [];
    for (let i = 0; i < w.length; i++) {
      const k = (r + d * i) * N + c + (1 - d) * i;
      if (!st.g[k]) { st.g[k] = w[i]; nw.push(k); }
      if (d) st.v[k] = 1; else st.h[k] = 1;
    }
    st.pl.push({ id: word.id, r, c, d, L: w.length, nw });
  }
  function unplace(st) {
    const p = st.pl.pop(), N = st.N;
    for (let i = 0; i < p.L; i++) {
      const k = (p.r + p.d * i) * N + p.c + (1 - p.d) * i;
      if (p.d) st.v[k] = 0; else st.h[k] = 0;
    }
    for (const k of p.nw) st.g[k] = null;
  }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- one randomised build ----------
  function attempt(words, N, mode, rnd, budget = 250) {
    const st = mk(N), tfs = MODES[mode], sym = tfs.length > 1, ctr = (N - 1) / 2;
    const rem = new Set(words.filter(w => w.letters.length <= N).map(w => w.id));
    const noise = 2 + rnd() * 6, selfBonus = rnd() < 0.5 ? N * 0.35 : 0;

    function fillOrbit(slot) {
      const others = orbit(slot, tfs, N).slice(1);
      const go = j => {
        if (j === others.length) return true;
        const s = others[j];
        const ids = shuffle([...rem].filter(id => words[id].letters.length === s.L), rnd);
        for (const id of ids) {
          if (canPlace(st, words[id].letters, s.r, s.c, s.d) < 0) continue;
          place(st, words[id], s.r, s.c, s.d); rem.delete(id);
          if (go(j + 1)) return true;
          unplace(st); rem.add(id);
        }
        return false;
      };
      return go(0);
    }
    function tryPlace(id, r, c, d) {
      const before = st.pl.length;
      place(st, words[id], r, c, d); rem.delete(id);
      if (!sym || fillOrbit({ r, c, d, L: words[id].letters.length })) return true;
      while (st.pl.length > before) { const p = st.pl[st.pl.length - 1]; unplace(st); rem.add(p.id); }
      return false;
    }

    // first answer: one of the longest, near the centre (self-symmetric slots favoured)
    const pool = shuffle([...rem].sort((a, b) => words[b].letters.length - words[a].letters.length).slice(0, 4), rnd);
    let started = false;
    for (const id of pool) {
      const L = words[id].letters.length, slots = [];
      for (let d = 0; d < 2; d++) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if ((d ? r : c) + L > N) continue;
        const mr = r + d * (L - 1) / 2, mc = c + (1 - d) * (L - 1) / 2;
        const self = sym && orbit({ r, c, d, L }, tfs, N).length === 1;
        slots.push({ r, c, d, s: -Math.hypot(mr - ctr, mc - ctr) + rnd() * N * 0.3 + (self ? selfBonus : 0) });
      }
      slots.sort((a, b) => b.s - a.s);
      for (const s of slots.slice(0, 30)) {
        if (canPlace(st, words[id].letters, s.r, s.c, s.d) >= 0 && tryPlace(id, s.r, s.c, s.d)) { started = true; break; }
      }
      if (started) break;
    }

    let best = evaluate(st, words), nodes = 0;
    const B = sym ? 3 : 2;
    const collect = () => {
      const byLetter = {};
      for (let k = 0; k < N * N; k++) if (st.g[k] && !(st.h[k] && st.v[k])) (byLetter[st.g[k]] ||= []).push(k);
      const cands = [], seen = new Set();
      for (const id of rem) {
        const w = words[id].letters, L = w.length;
        for (let i = 0; i < L; i++) {
          const cells = byLetter[w[i]];
          if (!cells) continue;
          for (const k of cells) {
            const row = (k / N) | 0, col = k % N;
            for (let d = 0; d < 2; d++) {
              if (d ? st.v[k] : st.h[k]) continue;
              const r = row - d * i, c = col - (1 - d) * i, key = id + ':' + r + ':' + c + ':' + d;
              if (seen.has(key)) continue;
              seen.add(key);
              const x = canPlace(st, w, r, c, d);
              if (x < 1) continue;
              const mr = r + d * (L - 1) / 2, mc = c + (1 - d) * (L - 1) / 2;
              const self = sym && orbit({ r, c, d, L }, tfs, N).length === 1;
              cands.push({ id, r, c, d, s: x * 10 + L * 0.7 + (self ? 6 : 0) + rnd() * noise - Math.hypot(mr - ctr, mc - ctr) * 0.35 });
            }
          }
        }
      }
      return cands.sort((a, b) => b.s - a.s);
    };
    const dfs = () => {
      if (!rem.size) return true;
      if (nodes > budget) return false;
      let tried = 0;
      for (const cd of collect()) {
        if (tried >= B || nodes > budget) break;
        const before = st.pl.length;
        if (!tryPlace(cd.id, cd.r, cd.c, cd.d)) continue;
        nodes++; tried++;
        if (st.pl.length > best.placed) best = evaluate(st, words);
        if (dfs()) return true;
        while (st.pl.length > before) { const p = st.pl[st.pl.length - 1]; unplace(st); rem.add(p.id); }
      }
      return false;
    };
    if (started) dfs();
    if (!rem.size) return evaluate(st, words);
    return best;
  }

  function evaluate(st, words) {
    const N = st.N;
    let crossings = 0, white = 0, first = -1, r0 = N, r1 = -1, c0 = N, c1 = -1;
    for (let k = 0; k < N * N; k++) if (st.g[k]) {
      white++; if (first < 0) first = k;
      if (st.h[k] && st.v[k]) crossings++;
      const r = (k / N) | 0, c = k % N;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c);
    }
    let reach = 0;
    if (first >= 0) {
      const seen = new Uint8Array(N * N), q = [first]; seen[first] = 1;
      while (q.length) {
        const k = q.pop(); reach++;
        const r = (k / N) | 0, c = k % N;
        for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
          if (nr < 0 || nc < 0 || nr >= N || nc >= N) continue;
          const j = nr * N + nc;
          if (st.g[j] && !seen[j]) { seen[j] = 1; q.push(j); }
        }
      }
    }
    const placed = st.pl.length;
    return {
      N, placed, total: words.length, crossings, white, connected: white > 0 && reach === white,
      complete: placed === words.length && reach === white,
      area: (r1 - r0 + 1) * (c1 - c0 + 1),
      pl: st.pl.map(p => ({ id: p.id, r: p.r, c: p.c, d: p.d, L: p.L })),
    };
  }
  function better(a, b) {
    if (!b) return true;
    if (a.complete !== b.complete) return a.complete;
    if (a.connected !== b.connected) return a.connected;
    if (a.placed !== b.placed) return a.placed > b.placed;
    if (a.crossings !== b.crossings) return a.crossings > b.crossings;
    return a.area < b.area;
  }

  // ---------- search driver ----------
  async function generate(words, opts, onProgress) {
    const { mode, size } = opts, sym = mode !== 'none';
    const rnd = Math.random;
    if (!words.length) return null;
    const maxLen = Math.max(...words.map(w => w.letters.length));
    const total = words.reduce((s, w) => s + w.letters.length, 0);
    let sizes;
    if (size) sizes = [size];
    else {
      let n = Math.max(maxLen, Math.ceil(Math.sqrt(total * 1.5)), 5);
      if (sym && n % 2 === 0) n++;
      sizes = [];
      for (; n <= 31 && sizes.length < 9; n += sym ? 2 : 1) sizes.push(n);
    }
    let best = null;
    for (const N of sizes) {
      if (opts.cancelled && opts.cancelled()) break;
      const budget = size ? 3500 : sym ? 900 : 500;
      const t0 = performance.now();
      let bestN = null, lastYield = t0, tries = 0;
      while (performance.now() - t0 < budget) {
        const res = attempt(words, N, mode, rnd); tries++;
        if (better(res, bestN)) bestN = res;
        if (performance.now() - lastYield > 40) {
          onProgress && onProgress(N, bestN, tries);
          await new Promise(r => setTimeout(r, 0));
          lastYield = performance.now();
        }
      }
      if (better(bestN, best)) best = bestN;
      if (best && best.complete) break;
    }
    return best;
  }

  // ---------- final grid ----------
  function finalize(res, words, opts) {
    const { mode, size } = opts;
    let N = res.N, pl = res.pl.map(p => ({ ...p }));
    let S = N, offR = 0, offC = 0;
    if (!size && pl.length) {
      const rowsSym = ['rot', 'tb', 'both'].includes(mode), colsSym = ['rot', 'lr', 'both'].includes(mode);
      let r0 = N, r1 = -1, c0 = N, c1 = -1;
      for (const p of pl) {
        r0 = Math.min(r0, p.r); c0 = Math.min(c0, p.c);
        r1 = Math.max(r1, p.r + p.d * (p.L - 1)); c1 = Math.max(c1, p.c + (1 - p.d) * (p.L - 1));
      }
      let t = r0, b = N - 1 - r1, l = c0, rr = N - 1 - c1;
      if (rowsSym) t = b = Math.min(t, b);
      if (colsSym) l = rr = Math.min(l, rr);
      const h = N - t - b, w = N - l - rr;
      S = Math.max(h, w);
      while ((rowsSym && (S - h) % 2) || (colsSym && (S - w) % 2)) S++;
      offR = -t + Math.floor((S - h) / 2); offC = -l + Math.floor((S - w) / 2);
      for (const p of pl) { p.r += offR; p.c += offC; }
    }
    return build(words, S, pl, mode);
  }

  // turns a size + placements into the drawable model (numbers, entries, checks)
  function build(words, S, pl, mode) {
    const cells = new Array(S * S).fill(null), cover = new Uint8Array(S * S);
    for (const p of pl) {
      const w = words[p.id].letters;
      for (let i = 0; i < p.L; i++) { const k = (p.r + p.d * i) * S + p.c + (1 - p.d) * i; cells[k] = w[i]; cover[k] |= p.d ? 2 : 1; }
    }
    const W = (r, c) => r >= 0 && c >= 0 && r < S && c < S && !!cells[r * S + c];
    // standard numbering, row by row
    const nums = new Array(S * S).fill(0);
    let n = 0;
    for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
      if (!W(r, c)) continue;
      const a = !W(r, c - 1) && W(r, c + 1), dn = !W(r - 1, c) && W(r + 1, c);
      if (a || dn) nums[r * S + c] = ++n;
    }
    const entries = pl.map(p => ({ num: nums[p.r * S + p.c], d: p.d, r: p.r, c: p.c, L: p.L, word: words[p.id] }))
      .sort((a, b) => a.d - b.d || a.num - b.num);
    // sanity: every light in the grid must be one of the answers
    const starts = new Set(entries.map(e => e.r + ',' + e.c + ',' + e.d));
    let stray = 0, crossings = 0, white = 0, first = -1;
    for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
      if (W(r, c) && !W(r, c - 1) && W(r, c + 1) && !starts.has(r + ',' + c + ',0')) stray++;
      if (W(r, c) && !W(r - 1, c) && W(r + 1, c) && !starts.has(r + ',' + c + ',1')) stray++;
    }
    for (let k = 0; k < S * S; k++) if (cells[k]) { white++; if (first < 0) first = k; if (cover[k] === 3) crossings++; }
    let reach = 0;
    if (first >= 0) {
      const seen = new Uint8Array(S * S), q = [first]; seen[first] = 1;
      while (q.length) {
        const k = q.pop(); reach++;
        const r = (k / S) | 0, c = k % S;
        for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
          if (!W(nr, nc)) continue;
          const j = nr * S + nc;
          if (!seen[j]) { seen[j] = 1; q.push(j); }
        }
      }
    }
    const placedIds = new Set(pl.map(p => p.id));
    return {
      S, cells, nums, entries, mode, stray, crossings,
      connected: white > 0 && reach === white,
      unplaced: words.filter(w => !placedIds.has(w.id)),
    };
  }

  // rebuilds a saved layout ({S, pl:[{k: letters, r, c, d}]}) against the current answer list
  function restore(words, layout, mode) {
    const S = layout && Number.isInteger(layout.S) && layout.S > 1 && layout.S <= 40 ? layout.S : 0;
    if (!S) return null;
    const byK = new Map(words.map(w => [w.letters, w])), used = new Set(), pl = [];
    for (const p of Array.isArray(layout.pl) ? layout.pl : []) {
      const w = p && byK.get(p.k);
      if (!w || used.has(w.id)) continue;
      const r = p.r | 0, c = p.c | 0, d = p.d ? 1 : 0, L = w.letters.length;
      if (r < 0 || c < 0 || (d ? r + L > S || c >= S : c + L > S || r >= S)) continue;
      used.add(w.id); pl.push({ id: w.id, r, c, d, L });
    }
    return build(words, S, pl, mode);
  }
  function layoutOf(model) {
    return { S: model.S, pl: model.entries.map(e => ({ k: e.word.letters, r: e.r, c: e.c, d: e.d })) };
  }

  // checks the black/white pattern really is symmetric
  function isSymmetric(model) {
    const { S, cells, mode } = model;
    const ok = (f) => { for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) { const [a, b] = f(r, c); if (!!cells[r * S + c] !== !!cells[a * S + b]) return false; } return true; };
    const m = (r, c) => [r, S - 1 - c], t = (r, c) => [S - 1 - r, c], ro = (r, c) => [S - 1 - r, S - 1 - c];
    return { none: true, lr: ok(m), tb: ok(t), rot: ok(ro), both: ok(m) && ok(t) }[mode];
  }

  // a heads-up when the answer lengths cannot pair up for rotational symmetry
  function symmetryHint(words, mode) {
    if (mode !== 'rot') return '';
    const count = {};
    for (const w of words) count[w.letters.length] = (count[w.letters.length] || 0) + 1;
    const odd = Object.keys(count).filter(L => count[L] % 2).map(Number);
    const bad = odd.filter(L => L % 2 === 0);
    if (odd.length > 2 || bad.length) {
      return `Rotational symmetry pairs each answer with another of the same length; only up to two odd-length answers can sit alone through the centre. Unpaired lengths: ${odd.join(', ')}.`;
    }
    return '';
  }

  return { parse, serialise, generate, finalize, restore, layoutOf, isSymmetric, symmetryHint, MODE_NAMES };
})();
if (typeof module !== 'undefined') module.exports = CW;
