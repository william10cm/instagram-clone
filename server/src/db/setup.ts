// This script reads schema.sql and runs it against the database,
// which creates all of our tables. Run it once with: npm run db:setup

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "./pool.js";

// Figure out the folder this file lives in, so we can find schema.sql
// next to it no matter where the script is run from.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function setup() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");

  console.log("Creating tables...");
  await pool.query(sql);
  console.log("Done! All tables are ready.");

  // Close the connection pool so the script can exit cleanly.
  await pool.end();
}

setup().catch((error) => {
  console.error("Failed to set up the database:", error);
  process.exit(1);
});
