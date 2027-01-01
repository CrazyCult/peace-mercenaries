// PEACE Sync : reçoit et garde le roster et les batailles envoyés par l'onglet « Peace » de Parlamentum Brain.
//
// Variables d'environnement (Vercel → Settings → Environment Variables) :
//   PEACE_KEY                              code choisi par PEACE, à saisir dans l'onglet Peace de l'extension
//   KV_REST_API_URL / KV_REST_API_TOKEN    créées en reliant une base « Upstash for Redis » au projet
//   (ou UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
//
// GET  /api/peace                     → public : { members, battles, updatedAt } (sans les batailles masquées)
// GET  /api/peace + x-peace-key       → pareil, batailles masquées comprises
// POST /api/peace + x-peace-key       → une action, puis renvoie l'état complet
//   { action: 'add', member: { id, name, role } }      ajoute ou renomme un mercenaire
//   { action: 'remove', id }                            le retire du roster (ses dégâts passés restent)
//   { action: 'hide' | 'show', id }                     masque ou réaffiche une bataille sur le site
//   { action: 'sync', members: [...], battles: [...] }  statistiques lues dans le jeu
//   { action: 'ranking', total, players: [...], members: [...] }  top mondial (indice de guerrier) et place des mercenaires

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MEMBERS = 'peace:members', BATTLES = 'peace:battles', META = 'peace:meta';
const MAX_MEMBERS = 100, MAX_BATTLES = 100, MAX_KEPT = 1000, MAX_RANKED = 50;
const bad = (m) => Object.assign(new Error(m), { status: 400 });
const str = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const oneOf = (v, l) => (l.includes(v) ? v : l[0]);

export function sameKey(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function redisConf(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

/** Plusieurs commandes Redis en un aller-retour (API REST d'Upstash). */
export async function redis(conf, cmds, fetchImpl = fetch) {
  const r = await fetchImpl(`${conf.url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${conf.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  const out = await r.json();
  return out.map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}

export const parseHash = (arr) => { const o = {}; for (let i = 0; i + 1 < (arr?.length ?? 0); i += 2) { try { o[arr[i]] = JSON.parse(arr[i + 1]); } catch { /* ignorer */ } } return o; };

export function cleanMember(m) {
  if (!m || !ID.test(String(m.id ?? '')) || !str(m.name)) throw bad('mercenaire invalide');
  return { id: m.id, name: str(m.name), level: num(m.level), strength: num(m.strength), careerDamage: num(m.careerDamage), xp: num(m.xp ?? m.totalXp), profileUrl: `https://parlamentum.org/profile/${m.id}` };
}

export function cleanBattle(b) {
  const war = /^([A-Za-z0-9_]{1,50})-(A|D)$/.exec(String(b?.id ?? ''));
  if (!war || !str(b.title, 160) || !/^\d{4}-\d\d-\d\d$/.test(b.date ?? '') || !Array.isArray(b.contributions)) throw bad('bataille invalide');
  const contributions = b.contributions.slice(0, MAX_MEMBERS).map((c) => {
    if (!ID.test(String(c?.memberId ?? '')) || num(c.damage) === null) throw bad('contribution invalide');
    return { memberId: c.memberId, name: str(c.name), damage: c.damage };
  });
  return {
    id: b.id, title: str(b.title, 160), date: b.date, url: `https://parlamentum.org/wars/${war[1]}`,
    service: oneOf(b.service, ['land', 'naval', 'security']), side: war[2] === 'A' ? 'Attacker' : 'Defender',
    result: oneOf(b.result, ['', 'Victory', 'Defeat', 'Cancelled', 'Ongoing']), contributions,
  };
}

/** Indice de guerrier : dégâts moyens d'une frappe à énergie pleine, armes T1, sans bonus ni critique (formules du Book). */
export function warriorIndex(level, strength) {
  const energy = Math.ceil(Math.min(300, 100 + 5 * (level - 1)) / 10), weapons = 1 + Math.floor(15 * (level / 120) ** 0.9);
  return Math.round(energy * weapons * (5 + 300 * (strength / 300) ** 0.9));
}

/** L'indice est recalculé ici : le site n'affiche jamais un indice envoyé tel quel. */
export function cleanRanking(body, now) {
  if (!Array.isArray(body.players) || !Array.isArray(body.members) || !body.players.length || body.players.length > MAX_RANKED || body.members.length > MAX_MEMBERS) throw bad('classement invalide');
  const fighter = (p) => {
    const level = num(p?.level), strength = num(p?.strength);
    if (!ID.test(String(p?.id ?? '')) || !str(p.name) || !level || strength === null) throw bad('joueur invalide');
    return { id: p.id, name: str(p.name), country: str(p.country), level, strength, index: warriorIndex(level, strength) };
  };
  const players = body.players.map(fighter).sort((a, b) => b.index - a.index || b.strength - a.strength || b.level - a.level).map((p, i) => ({ ...p, rank: i + 1 }));
  return { at: now, total: num(body.total), players, members: body.members.map((p) => ({ ...fighter(p), rank: num(p.rank) || null })) };
}

export async function readPeace(conf, all, fetchImpl) {
  const [m, b, meta] = await redis(conf, [['HGETALL', MEMBERS], ['HGETALL', BATTLES], ['HGETALL', META]], fetchImpl);
  const battles = Object.values(parseHash(b)).filter((x) => all || !x.hidden).sort((x, y) => y.date.localeCompare(x.date));
  const roster = parseHash(m), { updatedAt = null, ranking = null } = parseHash(meta);
  return {
    members: Object.values(roster).sort((x, y) => (x.addedAt ?? 0) - (y.addedAt ?? 0)),
    battles: all ? battles : battles.map(({ hidden: _h, ...x }) => x),
    updatedAt,
    ranking: ranking && { ...ranking, members: ranking.members.filter((x) => Object.hasOwn(roster, x.id)) },
  };
}

export async function applyPeace(conf, body, fetchImpl, now = Date.now()) {
  const state = await readPeace(conf, true, fetchImpl);
  const roster = new Map(state.members.map((m) => [m.id, m])), known = new Map(state.battles.map((b) => [b.id, b]));
  const cmds = [];
  const set = (key, doc) => cmds.push(['HSET', key, doc.id, JSON.stringify(doc)]);
  switch (body?.action) {
    case 'add': {
      const m = cleanMember(body.member), old = roster.get(m.id);
      if (!old && roster.size >= MAX_MEMBERS) throw bad('roster plein');
      const stats = Object.fromEntries(['level', 'strength', 'careerDamage', 'xp'].map((k) => [k, m[k] ?? old?.[k] ?? null]));
      set(MEMBERS, { ...m, ...stats, role: str(body.member.role) || old?.role || '', addedAt: old?.addedAt ?? now });
      break;
    }
    case 'remove':
      if (!ID.test(String(body.id ?? ''))) throw bad('identifiant invalide');
      cmds.push(['HDEL', MEMBERS, body.id]);
      break;
    case 'hide': case 'show': {
      const b = known.get(body.id);
      if (!b) throw bad('bataille inconnue');
      set(BATTLES, { ...b, hidden: body.action === 'hide' });
      break;
    }
    case 'sync': {
      if (!Array.isArray(body.members) || !Array.isArray(body.battles) || body.members.length > MAX_MEMBERS || body.battles.length > MAX_BATTLES) throw bad('envoi invalide');
      for (const x of body.members) {
        const m = cleanMember(x), old = roster.get(m.id);
        if (old) set(MEMBERS, { ...old, ...m }); // retiré entre-temps : on ne le remet pas
      }
      for (const x of body.battles) {
        const b = cleanBattle(x), old = known.get(b.id);
        if (!old && known.size >= MAX_KEPT) throw Object.assign(new Error('trop de batailles'), { status: 507 });
        // Les dégâts d'un ancien membre restent dans la bataille.
        const past = (old?.contributions ?? []).filter((c) => !roster.has(c.memberId) && !b.contributions.some((d) => d.memberId === c.memberId));
        set(BATTLES, { ...b, contributions: [...b.contributions, ...past], hidden: old?.hidden ?? false });
      }
      cmds.push(['HSET', META, 'updatedAt', JSON.stringify(now)]);
      break;
    }
    case 'ranking':
      cmds.push(['HSET', META, 'ranking', JSON.stringify(cleanRanking(body, now))]);
      break;
    default: throw bad('action inconnue');
  }
  await redis(conf, cmds, fetchImpl);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-peace-key');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'méthode non permise' });
  const given = req.headers['x-peace-key'], expected = process.env.PEACE_KEY;
  const team = !!expected && sameKey(String(given ?? ''), expected);
  if (given !== undefined && !expected) return res.status(500).json({ error: 'PEACE_KEY manquant dans Vercel' });
  if (!team && (req.method === 'POST' || given !== undefined)) return res.status(401).json({ error: 'code PEACE invalide' });
  const conf = redisConf();
  if (!conf) return res.status(500).json({ error: 'base Redis non configurée dans Vercel (Upstash)' });
  try {
    if (req.method === 'POST') await applyPeace(conf, typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body);
    return res.status(200).json(await readPeace(conf, team));
  } catch (e) {
    return res.status(e.status ?? 500).json({ error: e.status ? e.message : 'erreur du serveur' });
  }
}
