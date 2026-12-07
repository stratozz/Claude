// "Which of us?" — icebreaker game on Cloudflare Workers.
// Static pages come from ./public; everything under /api/ goes to one Durable Object
// that holds the game. Phones and the big screen long-poll /api/state for changes.

import { DurableObject } from 'cloudflare:workers';
import { SETTINGS, ROUNDS, BONUS } from './questions.js';

const MAX_PLAYERS = 40;
const POLL_MS = 25000;
const CHIP_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ff9f1c',
  '#2ec4b6', '#f15bb5', '#a3e635', '#f4f1de', '#00bbf9', '#ffadad', '#bdb2ff', '#fdffb6', '#9bf6ff', '#e07a5f'];
const ID_RE = /^[a-zA-Z0-9]{8,40}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const stub = env.GAME.get(env.GAME.idFromName('main'));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}

function freshGame(players = {}) {
  // Plain JSON so it can be stored as-is.
  return {
    v: 1,
    players,              // playerId -> { name }
    phase: 'lobby',       // lobby | question | results | end
    seq: ROUNDS.length,   // number of rounds in play; ROUNDS.length + 1 once the bonus starts
    idx: -1,
    answers: {},          // playerId -> number[] (current round only)
    tokens: [],           // [{ pid, icon, color, picks }] for the current round, shuffled
    revealed: [],         // token indexes revealed by the host
    bonusPlayed: false,
    startedAt: 0,
  };
}

export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.waiters = new Set();
    this.g = freshGame();
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get('game');
      if (saved) this.g = saved;
    });
  }

  // ---------- helpers ----------
  round(i = this.g.idx) {
    if (i < 0) return null;
    return i < ROUNDS.length ? ROUNDS[i] : BONUS;
  }

  async changed() {
    this.g.v++;
    await this.ctx.storage.put('game', this.g);
    for (const w of this.waiters) w();
    this.waiters.clear();
  }

  roundInfo() {
    const r = this.round();
    if (!r) return null;
    const bonus = r === BONUS;
    return {
      idx: this.g.idx,
      number: bonus ? null : this.g.idx + 1,
      total: ROUNDS.length,
      bonus,
      title: r.title,
      bg: r.bg,
      statements: r.statements,
      noneLabel: SETTINGS.noneLabel,
    };
  }

  startRound(i) {
    Object.assign(this.g, { idx: i, phase: 'question', answers: {}, tokens: [], revealed: [], startedAt: Date.now() });
  }

  lockRound() {
    const g = this.g;
    const r = this.round();
    const responders = shuffle(Object.keys(g.answers).filter((pid) => g.players[pid] && g.answers[pid].length));
    const icons = shuffle(r.icons);
    const colors = shuffle(CHIP_COLORS);
    g.tokens = responders.map((pid, i) => ({
      pid,
      icon: icons[i % icons.length],
      color: colors[i % colors.length],
      picks: g.answers[pid].slice(),
    }));
    g.revealed = [];
    g.phase = 'results';
  }

  // ---------- views ----------
  hostView() {
    const g = this.g;
    const view = {
      v: g.v,
      phase: g.phase,
      title: SETTINGS.gameTitle,
      keyless: !this.env.HOST_KEY,
      players: Object.entries(g.players).map(([id, p]) => ({ id, name: p.name })),
      round: this.roundInfo(),
      bonusAvailable: !!BONUS && !g.bonusPlayed,
    };
    if (g.phase === 'question') {
      const done = (pid) => (g.answers[pid] || []).length > 0;
      view.answered = Object.keys(g.players).filter(done).length;
      view.waitingFor = Object.entries(g.players).filter(([pid]) => !done(pid)).map(([, p]) => p.name);
      view.answerMs = SETTINGS.answerSeconds * 1000;
      view.endsInMs = Math.max(0, SETTINGS.answerSeconds * 1000 - (Date.now() - g.startedAt));
    }
    if (g.phase === 'results') {
      view.tokens = g.tokens.map((t, i) => ({
        tid: i,
        icon: t.icon,
        color: t.color,
        picks: t.picks,
        name: g.revealed.includes(i) ? (g.players[t.pid] || { name: '(left)' }).name : null,
      }));
    }
    return view;
  }

  playerView(pid) {
    const g = this.g;
    const p = g.players[pid];
    const view = { v: g.v, phase: g.phase, title: SETTINGS.gameTitle, me: p ? { name: p.name } : null, round: null };
    if (!p) return view;
    if (g.phase === 'question' || g.phase === 'results') {
      view.round = this.roundInfo();
      view.picks = (g.answers[pid] || []).slice();
    }
    if (g.phase === 'results') {
      const i = g.tokens.findIndex((t) => t.pid === pid);
      if (i >= 0) view.token = { icon: g.tokens[i].icon, color: g.tokens[i].color, revealed: g.revealed.includes(i) };
    }
    return view;
  }

  // ---------- actions ----------
  playerAction(action, body) {
    const g = this.g;
    const pid = String(body.id || '');
    if (!ID_RE.test(pid)) return [400, { error: 'bad id' }];

    if (action === 'join') {
      let name = cleanName(body.name);
      if (!name) return [400, { error: 'Please type your name' }];
      if (!g.players[pid] && Object.keys(g.players).length >= MAX_PLAYERS) return [403, { error: 'The game is full' }];
      const taken = new Set(Object.entries(g.players).filter(([id]) => id !== pid).map(([, p]) => p.name.toLowerCase()));
      if (taken.has(name.toLowerCase())) {
        let n = 2;
        while (taken.has(`${name} ${n}`.toLowerCase())) n++;
        name = `${name} ${n}`;
      }
      g.players[pid] = { name };
      return [200, { ok: true }];
    }

    if (action === 'answer') {
      if (!g.players[pid]) return [403, { error: 'Please join again' }];
      if (g.phase !== 'question') return [409, { error: 'Answers are locked' }];
      const none = this.round().statements.length;
      let picks = [...new Set((Array.isArray(body.picks) ? body.picks : []).map(Number))]
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= none)
        .sort((a, b) => a - b);
      if (picks.includes(none)) picks = [none];
      g.answers[pid] = picks;
      return [200, { ok: true }];
    }
    return [404, { error: 'unknown action' }];
  }

  hostAction(action, body) {
    const g = this.g;
    const ok = [200, { ok: true }];
    const nope = [409, { error: `can't ${action} now` }];
    switch (action) {
      case 'start':
        if (g.phase !== 'lobby') return nope;
        this.startRound(0);
        return ok;
      case 'lock':
        if (g.phase !== 'question') return nope;
        this.lockRound();
        return ok;
      case 'unlock':
        if (g.phase !== 'results') return nope;
        Object.assign(g, { phase: 'question', tokens: [], revealed: [], startedAt: Date.now() - (SETTINGS.answerSeconds - 15) * 1000 });
        return ok;
      case 'reveal': {
        const tid = Number(body.tid);
        if (g.phase !== 'results' || !g.tokens[tid] || g.revealed.includes(tid)) return nope;
        g.revealed.push(tid);
        return ok;
      }
      case 'revealAll':
        if (g.phase !== 'results') return nope;
        g.revealed = g.tokens.map((_, i) => i);
        return ok;
      case 'next':
        if (g.phase !== 'results') return nope;
        if (g.idx < g.seq - 1) this.startRound(g.idx + 1);
        else g.phase = 'end';
        return ok;
      case 'bonus':
        if (g.phase !== 'end' || !BONUS || g.bonusPlayed) return nope;
        g.bonusPlayed = true;
        g.seq = ROUNDS.length + 1;
        this.startRound(ROUNDS.length);
        return ok;
      case 'restart':
        this.g = freshGame(g.players);
        this.g.v = g.v;
        return ok;
      case 'remove': {
        const pid = String(body.id || '');
        delete g.players[pid];
        delete g.answers[pid];
        return ok;
      }
      default:
        return [404, { error: 'unknown action' }];
    }
  }

  // ---------- http ----------
  async fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;
    const isHost = !this.env.HOST_KEY || request.headers.get('x-host-key') === this.env.HOST_KEY;

    if (request.method === 'GET' && p === '/api/state') {
      const role = url.searchParams.get('role');
      if (role === 'host' && !isHost) return json({ error: 'Wrong host key' }, 403);
      const pid = String(url.searchParams.get('id') || '');
      const since = Number(url.searchParams.get('since')) || 0;
      if (since === this.g.v) {
        // Long poll: wait for the next change, or give up after POLL_MS.
        await new Promise((resolve) => {
          const t = setTimeout(done, POLL_MS);
          const self = this;
          function done() { clearTimeout(t); self.waiters.delete(done); resolve(); }
          this.waiters.add(done);
        });
      }
      return json(role === 'host' ? this.hostView() : this.playerView(pid));
    }

    if (request.method === 'POST') {
      const m = p.match(/^\/api\/(host\/)?([a-zA-Z]+)$/);
      if (!m) return json({ error: 'not found' }, 404);
      const text = await request.text();
      if (text.length > 10000) return json({ error: 'too large' }, 413);
      let body = {};
      try { body = JSON.parse(text || '{}'); } catch { /* ignore */ }
      if (m[1] && !isHost) return json({ error: 'Wrong host key' }, 403);
      const [status, out] = m[1] ? this.hostAction(m[2], body) : this.playerAction(m[2], body);
      if (status === 200) await this.changed();
      return json(out, status);
    }
    return json({ error: 'not found' }, 404);
  }
}
