export const COOKIE = 'NEUN_CMS_TOKEN';

/**
 * Info tampilan admin dari payload JWT (hanya untuk header). Tanda tangan tidak diverifikasi di sini;
 * setiap panggilan /api/admin/** diverifikasi dan dibatasi role ADMIN oleh backend.
 */
export function adminFromToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!p.exp || p.exp * 1000 <= Date.now() || p.role !== 'ADMIN') return null;
    return { name: p.name || '', email: p.email || '' };
  } catch {
    return null;
  }
}
