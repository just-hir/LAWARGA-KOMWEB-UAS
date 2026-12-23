import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;

function shouldUseSsl(connectionString) {
  const explicit = process.env.DATABASE_SSL?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;

  if (!connectionString) return false;
  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");
  if (isLocal) return false;

  return process.env.NODE_ENV === "production";
}

const connectionString = process.env.DATABASE_URL;
const useSsl = shouldUseSsl(connectionString);

export const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});
