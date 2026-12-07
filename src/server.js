import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { backend, BackendError } from './backend.js';
import { config } from './config.js';
import { decorate } from './format.js';
import { adminFromToken, COOKIE } from './session.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { ALL: 'Semua Pendaftar', UNPAID: 'Belum Membayar', PAID: 'Sudah Membayar', EXPIRED: 'Kedaluwarsa / Dibatalkan' };
const PAGE_SIZE = 20;
const normalizeType = (v) => (Object.hasOwn(TYPES, String(v).toUpperCase()) ? String(v).toUpperCase() : 'ALL');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(root, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

// CMS tidak boleh muncul di mesin pencari, dan respons berisi data pribadi tidak boleh di-cache.
app.use((req, res, next) => {
  res.set({
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  if (!req.path.startsWith('/css/') && !req.path.startsWith('/js/')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.static(path.join(root, 'public'), { maxAge: '1h' }));
app.use(cookieParser());

app.use((req, res, next) => {
  res.locals.admin = adminFromToken(req.cookies[COOKIE]);
  res.locals.googleClientId = config.googleClientId;
  res.locals.active = '';
  req.token = req.cookies[COOKIE];
  next();
});

const requireAdmin = (req, res, next) => (res.locals.admin ? next() : res.redirect('/masuk'));

app.get('/health', (_req, res) => res.json({ status: 'UP' }));

// ---------- autentikasi ----------

app.get('/masuk', (_req, res) => res.render('login'));

/** Hanya akun dengan role ADMIN (ADMIN_EMAILS di backend) yang mendapat cookie. */
app.post('/auth/google', express.json({ limit: '20kb' }), async (req, res) => {
  try {
    const auth = await backend.login(req.body?.credential);
    if (auth.user?.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Akun Google ini tidak terdaftar sebagai admin.' });
    }
    res.cookie(COOKIE, auth.token, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/',
      maxAge: 12 * 3600 * 1000,
    });
    res.json({ redirect: '/' });
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    res.status(e.status === 401 ? 401 : 502).json({ message: e.message });
  }
});

app.post('/auth/login', express.json({ limit: '20kb' }), async (req, res) => {
  try {
    const auth = await backend.loginPassword(req.body?.email, req.body?.password);
    if (auth.user?.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Akun ini tidak terdaftar sebagai admin.' });
    }
    res.cookie(COOKIE, auth.token, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/',
      maxAge: 12 * 3600 * 1000,
    });
    res.json({ redirect: '/' });
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    res.status(e.status === 401 ? 401 : 502).json({ message: e.message });
  }
});

app.post('/keluar', (_req, res) => {
  res.clearCookie(COOKIE, { path: '/' });
  res.redirect('/masuk');
});

// ---------- halaman ----------

app.get('/', requireAdmin, async (req, res) => {
  res.render('dashboard', { summary: await backend.summary(req.token), active: 'dashboard' });
});

app.get('/pendaftar', requireAdmin, async (req, res) => {
  const status = normalizeType(req.query.status);
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const page = Math.max(parseInt(req.query.page, 10) || 0, 0);
  const [result, summary] = await Promise.all([
    backend.registrations(req.token, { status, q, page, size: PAGE_SIZE }),
    backend.summary(req.token),
  ]);
  const link = (p) => `/pendaftar?${new URLSearchParams({ status, ...(q ? { q } : {}), page: String(p) })}`;
  res.render('registrations', {
    result: { ...result, items: result.items.map(decorate) },
    summary,
    status,
    typeLabel: TYPES[status],
    q,
    link,
    active: 'registrations',
  });
});

/** Ekspor laporan sebagai Excel (xlsx) atau PDF, diteruskan dari backend. */
app.get('/export', requireAdmin, async (req, res) => {
  const type = normalizeType(req.query.type);
  const format = String(req.query.format).toLowerCase() === 'pdf' ? 'pdf' : 'xlsx';
  const file = await backend.exportReport(req.token, type, format);
  res.set({
    'Content-Type': file.type || 'application/octet-stream',
    'Content-Disposition': file.disposition || `attachment; filename="laporan-${type.toLowerCase()}.${format}"`,
    'Content-Length': file.buffer.length,
  });
  res.send(file.buffer);
});

app.use((_req, res) => res.status(404).render('error', { message: 'Halaman tidak ditemukan.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof BackendError) {
    if (err.status === 401 || err.status === 403) {
      res.clearCookie(COOKIE, { path: '/' });
      return res.redirect('/masuk');
    }
    return res.status(502).render('error', { message: err.message });
  }
  console.error('Kesalahan tak terduga:', err);
  res.status(500).render('error', { message: 'Terjadi kesalahan pada server.' });
});

export { app };

if (process.env.VERCEL !== '1') {
  app.listen(config.port, () => {
    console.log(`Neun CMS berjalan di http://localhost:${config.port}`);
  });
}
