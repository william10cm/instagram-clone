import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function setup() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");

  console.log("Creating tables...");
  await pool.query(sql);
  console.log("Done! All tables are ready.");

  await pool.end();
}

setup().catch((error) => {
  console.error("Failed to set up the database:", error);
  process.exit(1);
});
