// Central app configuration. Committed on purpose (CLAUDE.md §8: no .env).
export const MONGODB_URI = 'mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER>.mongodb.net/roundmates';
export const PORT = 8080;

// Demo "logged-in" user until leo builds real auth.
// Wait till we see the id from joshua
export const CURRENT_USER_ID = "6a26bf11cace454de492f189";
