// Central app configuration. Committed on purpose (CLAUDE.md §8: no .env).
export const MONGODB_URI = 'mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER>.mongodb.net/roundmates';
export const PORT = 8080;

export const JWT_SECRET = '<YOUR_JWT_SECRET>'
export const TOKEN_EXPIRES_IN = 60 * 60 * 24 * 7

export const FRONTEND_URL = 'http://localhost:5173'

export const GMAIL_USER = '<YOUR_GMAIL_ADDRESS>'
export const GMAIL_APP_PASSWORD = '<YOUR_GMAIL_APP_PASSWORD>'
