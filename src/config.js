import dotenv from 'dotenv';

// Muat .env dari folder modul, lalu dari root proyek (nilai yang sudah ada tidak ditimpa).
dotenv.config({ path: ['.env', '../.env'], quiet: true });

const env = process.env;

export const config = {
  port: Number(env.CMS_PORT) || 8082,
  backendUrl: (env.BACKEND_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  // OAuth Client ID Google untuk CMS (boleh sama dengan Landing; harus ada di GOOGLE_CLIENT_IDS backend).
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  cookieSecure: env.COOKIE_SECURE === 'true',
};
