import fs from "node:fs";
import path from "node:path";

/**
 * Automatic build-time Supabase SQL migration runner.
 * Runs pending 20261201* migrations automatically on Vercel deploy whenever
 * POSTGRES_URL_NON_POOLING / POSTGRES_URL / DATABASE_URL / SUPABASE_DB_URL is set.
 * Safely exits 0 when no DB connection string or `pg` driver is present.
 */
async function main() {
  const dbUrl =
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    "";

  if (!dbUrl) {
    console.log("[auto-migrate] No Postgres URL in env — skipping SQL auto-migrate (zero-migration fallback active).");
    return;
  }

  let pg;
  try {
    pg = await import("pg");
  } catch {
    console.log("[auto-migrate] pg module not installed — skipping SQL auto-migrate.");
    return;
  }

  const Client = pg.Client ?? pg.default?.Client;
  if (!Client) return;

  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS public._gsa_auto_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const dir = path.join(process.cwd(), "supabase", "migrations");
    if (!fs.existsSync(dir)) return;

    const files = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith("20261201") && f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const check = await client.query(
        "SELECT 1 FROM public._gsa_auto_migrations WHERE filename = $1",
        [file],
      );
      if (check.rowCount && check.rowCount > 0) continue;

      const sql = fs.readFileSync(path.join(dir, file), "utf8");
      console.log(`[auto-migrate] Applying ${file}...`);
      await client.query(sql);
      await client.query(
        "INSERT INTO public._gsa_auto_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING",
        [file],
      );
      console.log(`[auto-migrate] Applied ${file}`);
    }
  } catch (err) {
    console.warn(
      "[auto-migrate] Warning (non-fatal, zero-migration fallback active):",
      err instanceof Error ? err.message : String(err),
    );
  } finally {
    await client.end().catch(() => {});
  }
}

main();
