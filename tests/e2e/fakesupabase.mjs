import { randomUUID } from 'node:crypto';

/**
 * Nachgestelltes Supabase für die Browser-Tests: Anmeldung (GoTrue), Datenbank (PostgREST, nur was die App nutzt) und Dateien (Storage).
 * Die Zugriffsregeln aus supabase/schema.sql sind vereinfacht nachgebildet (eigene Sicherung, nur Mitglieder sehen Gruppen).
 * @param {{ ORIGIN: string, SB: string, ok: (cond: boolean, msg: string) => void }} cfg
 */
export function fakeSupabase({ ORIGIN, SB }) {
  const KEY = 'anon-test-key';
  const fake = {
    users: new Map(), refresh: new Map(), files: new Map(), groups: [], members: [], posts: [], ratings: [], comments: [],
    mails: [], calls: [], confirm: true, refreshFails: false, deleted: 0,
  };
  const cors = {
    'access-control-allow-origin': ORIGIN,
    'access-control-allow-headers': 'apikey, authorization, content-type, x-upsert, prefer, cache-control, x-client-info',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
  };
  const json = (o, status = 200) => ({ status, contentType: 'application/json', headers: cors, body: o === null ? '' : JSON.stringify(o) });
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = u => 'eyJhbGciOiJIUzI1NiJ9.' + b64({ sub: u.id, email: u.email, user_metadata: { name: u.name }, exp: Math.floor(Date.now() / 1000) + 3600 }) + '.sig';
  const userOfToken = h => {
    const t = (h || '').replace(/^Bearer /, '');
    try { const p = JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()); return [...fake.users.values()].find(u => u.id === p.sub) || null; } catch { return null; }
  };
  function session(u) {
    const rt = 'rt' + randomUUID().replace(/-/g, '').slice(0, 20);
    fake.refresh.set(rt, u.id);
    return { access_token: jwt(u), token_type: 'bearer', expires_in: 3600, refresh_token: rt, user: { id: u.id, email: u.email, user_metadata: { name: u.name } } };
  }
  /** Adresse, die eine Mail von Supabase öffnen würde (Bestätigung oder Passwort vergessen). */
  fake.link = (email, type) => {
    const u = fake.users.get(email); u.confirmed = true;
    const s = session(u);
    return `#access_token=${s.access_token}&expires_in=3600&refresh_token=${s.refresh_token}&token_type=bearer&type=${type}`;
  };
  fake.addUser = (email, password, name) => { const u = { id: randomUUID(), email, password, name, confirmed: true }; fake.users.set(email, u); return u; };
  const nameOf = id => [...fake.users.values()].find(u => u.id === id)?.name;
  const isMember = (gid, uid) => fake.members.some(m => m.group_id === gid && m.user_id === uid);
  const filters = u => { const f = {}; for (const [k, v] of u.searchParams) if (/^(eq|in)\./.test(v)) f[k] = v.slice(3); return f; };
  const feed = (p, uid) => {
    const rs = fake.ratings.filter(r => r.post_id === p.id);
    return { ...p, author_name: nameOf(p.author) || 'Ehemaliges Mitglied', avg_stars: rs.length ? Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10 : 0, ratings: rs.length, my_stars: rs.find(r => r.user_id === uid)?.stars ?? null, comments: fake.comments.filter(c => c.post_id === p.id).length };
  };

  async function setup(ctx, { configured = true } = {}) {
    const p = await ctx.newPage();
    const errors = [], block = { on: false };
    p.on('pageerror', e => errors.push(e.message));
    if (process.env.DEBUG) p.on('console', m => console.log('  [console]', m.text()));
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await p.route(`${ORIGIN}/js/config.js`, r => r.fulfill({ contentType: 'text/javascript', body: `export const WORKER_URL = ''; export const SUPABASE_URL = '${configured ? SB : ''}'; export const SUPABASE_ANON_KEY = '${configured ? KEY : ''}';` }));
    if (configured) await p.route(u => u.origin === ORIGIN && (u.pathname === '/' || u.pathname === '/index.html'), async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace("connect-src 'self'", `connect-src 'self' ${SB}`) }); });
    await p.route(`${SB}/**`, r => handle(r, block).catch(e => { console.log('FAKE-FEHLER', e); r.fulfill(json({ message: String(e) }, 500)); }));
    return { p, errors, block };
  }

  async function handle(r, block) {
    const req = r.request(), u = new URL(req.url()), path = u.pathname, method = req.method();
    if (method === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const h = req.headers();
    // Signierte Bildadressen braucht der Browser ohne Schlüssel
    if (path.startsWith('/storage/v1/object/sign/') && method === 'GET') {
      const key = decodeURIComponent(path.slice('/storage/v1/object/sign/'.length)), f = fake.files.get(key);
      return f && u.searchParams.get('token') ? r.fulfill({ status: 200, contentType: f.type, headers: cors, body: f.body }) : r.fulfill(json({ error: 'not_found' }, 400));
    }
    if (h.apikey !== KEY) return r.fulfill(json({ message: 'No API key' }, 401));
    const body = () => { try { return req.postDataJSON(); } catch { return null; } };
    fake.calls.push(method + ' ' + path + (u.search ? u.search : ''));

    // ---- Anmeldung ----
    if (path === '/auth/v1/signup') {
      const { email, password, data } = body();
      if (fake.users.has(email)) return r.fulfill(json({ error_code: 'user_already_exists', msg: 'User already registered' }, 422));
      const usr = { id: randomUUID(), email, password, name: data?.name || '', confirmed: !fake.confirm };
      fake.users.set(email, usr);
      if (fake.confirm) { fake.mails.push({ type: 'signup', email, redirect: u.searchParams.get('redirect_to') }); return r.fulfill(json({ id: usr.id, email, user_metadata: { name: usr.name } })); }
      return r.fulfill(json(session(usr)));
    }
    if (path === '/auth/v1/token') {
      const b = body();
      if (u.searchParams.get('grant_type') === 'password') {
        const usr = fake.users.get(b.email);
        if (!usr || usr.password !== b.password) return r.fulfill(json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400));
        if (!usr.confirmed) return r.fulfill(json({ error_code: 'email_not_confirmed', msg: 'Email not confirmed' }, 400));
        return r.fulfill(json(session(usr)));
      }
      const id = fake.refresh.get(b.refresh_token);
      if (fake.refreshFails || !id) return r.fulfill(json({ error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400));
      fake.refresh.delete(b.refresh_token);
      return r.fulfill(json(session([...fake.users.values()].find(x => x.id === id))));
    }
    if (path === '/auth/v1/recover') { fake.mails.push({ type: 'recovery', email: body().email, redirect: u.searchParams.get('redirect_to') }); return r.fulfill(json({})); }
    const me = userOfToken(h.authorization);
    if (!me) return r.fulfill(json({ code: 'PGRST301', message: 'JWT invalid' }, 401));
    if (path === '/auth/v1/user' && method === 'PUT') { me.password = body().password; fake.calls.push('password ' + me.email); return r.fulfill(json({ id: me.id })); }
    if (path === '/auth/v1/logout') return r.fulfill({ status: 204, headers: cors });

    // ---- Dateien ----
    if (path.startsWith('/storage/v1/')) {
      if (block.on) return r.fulfill(json({ message: 'unavailable' }, 503));
      const rest = decodeURIComponent(path.slice('/storage/v1/object/'.length));
      if (path.startsWith('/storage/v1/object/list/')) {
        const bucket = rest.slice('list/'.length), { prefix, search } = body();
        if (bucket === 'backups' && prefix !== me.id) return r.fulfill(json([]));
        const f = fake.files.get(bucket + '/' + prefix + '/' + search);
        return r.fulfill(json(f ? [{ name: search, id: f.id, updated_at: f.t, metadata: { eTag: f.etag, size: f.body.length } }] : []));
      }
      if (path.startsWith('/storage/v1/object/sign/') && method === 'POST') {
        const bucket = rest.slice('sign/'.length), { paths } = body();
        return r.fulfill(json(paths.map(x => fake.files.has(bucket + '/' + x) && isMember(x.split('/')[0], me.id) ? { path: x, signedURL: `/object/sign/${bucket}/${x}?token=t${Date.now()}`, error: null } : { path: x, signedURL: null, error: 'not_found' })));
      }
      if (path.startsWith('/storage/v1/object/authenticated/')) {
        const f = fake.files.get(rest.slice('authenticated/'.length));
        return f ? r.fulfill({ status: 200, contentType: f.type, headers: cors, body: f.body }) : r.fulfill(json({ error: 'not_found' }, 400));
      }
      if (method === 'DELETE') { const bucket = rest; for (const x of body().prefixes) fake.files.delete(bucket + '/' + x); return r.fulfill(json([])); }
      if (method === 'POST') {
        const [bucket, ...parts] = rest.split('/'), key = rest, own = parts[0];
        if (bucket === 'backups' && own !== me.id) return r.fulfill(json({ statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }, 400));
        if (bucket === 'posts' && !isMember(own, me.id)) return r.fulfill(json({ statusCode: '403', error: 'Unauthorized' }, 400));
        if (fake.files.has(key) && h['x-upsert'] !== 'true') return r.fulfill(json({ statusCode: '409', error: 'Duplicate' }, 400));
        const buf = req.postDataBuffer() || Buffer.alloc(0);
        fake.files.set(key, { id: randomUUID(), body: buf, type: h['content-type'], etag: '"' + randomUUID().slice(0, 8) + '"', t: new Date().toISOString() });
        return r.fulfill(json({ Key: key, Id: fake.files.get(key).id }));
      }
    }

    // ---- Datenbank ----
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.slice('/rest/v1/rpc/'.length), b = body();
      if (fn === 'create_group') { const g = { id: randomUUID(), name: b.group_name, code: randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase(), owner: me.id, created_at: new Date().toISOString() }; fake.groups.push(g); fake.members.push({ group_id: g.id, user_id: me.id, joined_at: g.created_at }); return r.fulfill(json(g)); }
      if (fn === 'join_group') { const g = fake.groups.find(x => x.code === b.invite); if (!g) return r.fulfill(json({ code: 'P0001', message: 'bad_code' }, 400)); if (!isMember(g.id, me.id)) fake.members.push({ group_id: g.id, user_id: me.id, joined_at: new Date().toISOString() }); return r.fulfill(json(g)); }
      if (fn === 'new_code') { const g = fake.groups.find(x => x.id === b.gid && x.owner === me.id); if (!g) return r.fulfill(json({ code: 'P0001', message: 'not_owner' }, 400)); g.code = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase(); return r.fulfill(json(g.code)); }
      if (fn === 'delete_account') {
        fake.users.delete(me.email); fake.deleted++;
        const gone = new Set(fake.groups.filter(g => g.owner === me.id).map(g => g.id));
        fake.groups = fake.groups.filter(g => !gone.has(g.id)); fake.members = fake.members.filter(m => m.user_id !== me.id && !gone.has(m.group_id));
        fake.posts = fake.posts.filter(x => x.author !== me.id && !gone.has(x.group_id));
        return r.fulfill(json(null, 204));
      }
    }
    const table = path.slice('/rest/v1/'.length), f = filters(u);
    if (table === 'groups' && method === 'GET') return r.fulfill(json(fake.groups.filter(g => isMember(g.id, me.id) && (!f.owner || g.owner === f.owner))));
    if (table === 'groups' && method === 'DELETE') { const g = fake.groups.find(x => x.id === f.id && x.owner === me.id); if (g) { fake.groups = fake.groups.filter(x => x !== g); fake.members = fake.members.filter(m => m.group_id !== g.id); fake.posts = fake.posts.filter(x => x.group_id !== g.id); } return r.fulfill(json(null, 204)); }
    if (table === 'group_members' && method === 'GET') return r.fulfill(json(isMember(f.group_id, me.id) ? fake.members.filter(m => m.group_id === f.group_id).map(m => ({ user_id: m.user_id, joined_at: m.joined_at, profiles: { name: nameOf(m.user_id) } })) : []));
    if (table === 'group_members' && method === 'DELETE') { fake.members = fake.members.filter(m => !(m.group_id === f.group_id && m.user_id === f.user_id)); return r.fulfill(json(null, 204)); }
    if (table === 'post_feed') return r.fulfill(json(fake.posts.filter(x => isMember(x.group_id, me.id) && (!f.group_id || x.group_id === f.group_id) && (!f.id || x.id === f.id)).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(x => feed(x, me.id))));
    if (table === 'posts' && method === 'POST') {
      const b = body();
      if (!isMember(b.group_id, me.id) || !b.image.startsWith(b.group_id + '/')) return r.fulfill(json({ code: '42501', message: 'new row violates row-level security policy' }, 403));
      fake.posts.push({ ...b, author: me.id, created_at: new Date().toISOString() }); return r.fulfill(json(null, 201));
    }
    if (table === 'posts' && method === 'GET') return r.fulfill(json(fake.posts.filter(x => isMember(x.group_id, me.id) && (!f.author || x.author === f.author) && (!f.group_id || x.group_id === f.group_id)).map(x => ({ image: x.image }))));
    if (table === 'posts' && method === 'DELETE') { fake.posts = fake.posts.filter(x => !(x.id === f.id && (x.author === me.id || fake.groups.find(g => g.id === x.group_id)?.owner === me.id))); return r.fulfill(json(null, 204)); }
    if (table === 'ratings' && method === 'POST') { const b = body(); fake.ratings = fake.ratings.filter(x => !(x.post_id === b.post_id && x.user_id === me.id)); fake.ratings.push({ post_id: b.post_id, user_id: me.id, stars: b.stars }); return r.fulfill(json(null, 201)); }
    if (table === 'ratings' && method === 'DELETE') { fake.ratings = fake.ratings.filter(x => !(x.post_id === f.post_id && x.user_id === me.id)); return r.fulfill(json(null, 204)); }
    if (table === 'comments' && method === 'GET') return r.fulfill(json(fake.comments.filter(c => c.post_id === f.post_id).map(c => ({ ...c, profiles: { name: nameOf(c.author) } }))));
    if (table === 'comments' && method === 'POST') { const b = body(); fake.comments.push({ id: randomUUID(), post_id: b.post_id, body: b.body, author: me.id, created_at: new Date().toISOString() }); return r.fulfill(json(null, 201)); }
    if (table === 'comments' && method === 'DELETE') { fake.comments = fake.comments.filter(c => c.id !== f.id); return r.fulfill(json(null, 204)); }
    if (table === 'profiles' && method === 'PATCH') { me.name = body().name; return r.fulfill(json(null, 204)); }
    return r.fulfill(json({ message: 'unbekannt: ' + method + ' ' + path }, 404));
  }
  return { fake, setup, KEY };
}
