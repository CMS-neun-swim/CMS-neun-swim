import { config } from './config.js';

export class BackendError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(method, path, { token, body } = {}) {
  let res;
  try {
    res = await fetch(`${config.backendUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      // Ekspor laporan besar bisa memakan waktu lebih lama dari halaman biasa.
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new BackendError(503, 'Backend tidak dapat dihubungi. Coba lagi sebentar lagi.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new BackendError(res.status, data.message || 'Terjadi kesalahan pada server.');
  }
  return res;
}

export const backend = {
  login: async (credential) => (await call('POST', '/api/auth/google', { body: { credential } })).json(),
  loginPassword: async (email, password) => (await call('POST', '/api/auth/login', { body: { email, password } })).json(),
  summary: async (token) => (await call('GET', '/api/admin/summary', { token })).json(),
  registrations: async (token, { status, q, page, size }) => {
    const params = new URLSearchParams({ status, page: String(page), size: String(size) });
    if (q) params.set('q', q);
    return (await call('GET', `/api/admin/registrations?${params}`, { token })).json();
  },
  exportReport: async (token, type, format) => {
    const params = new URLSearchParams({ type, format });
    const res = await call('GET', `/api/admin/reports/export?${params}`, { token });
    return {
      buffer: Buffer.from(await res.arrayBuffer()),
      type: res.headers.get('content-type'),
      disposition: res.headers.get('content-disposition'),
    };
  },
};
