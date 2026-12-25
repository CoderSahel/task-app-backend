import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { migrate as migrateLite } from "drizzle-orm/pglite/migrator";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { config } from "../config";

const migrationsFolder = path.join(process.cwd(), "drizzle");

function connect(): { db: PgDatabase<PgQueryResultHKT>; prepareDatabase: () => Promise<void> } {
  if (config.databaseUrl) {
    const db = drizzlePg(new Pool({ connectionString: config.databaseUrl }));
    return { db, prepareDatabase: () => migratePg(db, { migrationsFolder }) };
  }
  // No database set: run Postgres in memory. Data is lost on restart.
  const db = drizzleLite(new PGlite());
  return { db, prepareDatabase: () => migrateLite(db, { migrationsFolder }) };
}

/** Call prepareDatabase() once at startup: it creates or updates the tables. */
export const { db, prepareDatabase } = connect();
