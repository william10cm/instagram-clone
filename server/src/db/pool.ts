// This file sets up our connection to the PostgreSQL database.
// We use a "connection pool", which keeps a small set of database
// connections open and reuses them. This is faster and safer than
// opening a brand new connection for every request.

import { Pool } from "pg";
import dotenv from "dotenv";

// Load the variables from our .env file into process.env
dotenv.config();

// The Pool automatically reads PGHOST, PGPORT, PGUSER, PGPASSWORD,
// and PGDATABASE from the environment. We pass them explicitly here
// so it is clear exactly what the app is using.
export const pool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

// A small helper so the rest of the app can run a query in one line.
// Example: const result = await query("SELECT * FROM users WHERE id = $1", [id]);
export function query(text: string, params?: unknown[]) {
  return pool.query(text, params);
}
