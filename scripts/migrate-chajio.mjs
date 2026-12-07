import { createClient } from '@libsql/client';
import { readdir, readFile } from 'node:fs/promises';

const url = process.env.DATABASE_URL;
const authToken = process.env.DATABASE_AUTH_TOKEN;
const testing = process.env.SAINSI_LOCAL_TEST === '1' &&
  process.env.NODE_ENV !== 'production' && url?.startsWith('file:');
if (!testing && (!url?.startsWith('libsql://') || !authToken)) {
  console.error('Set DATABASE_URL and DATABASE_AUTH_TOKEN for the shared libSQL database.');
  process.exit(1);
}

const db = createClient({ url, authToken });
try {
  await db.execute('CREATE TABLE IF NOT EXISTS hub_schema_migrations (name TEXT PRIMARY KEY NOT NULL)');
  const folder = new URL('../drizzle/', import.meta.url);
  const migrations = (await readdir(folder)).filter(name => name.endsWith('.sql')).sort();
  for (const name of migrations) {
    const source = await readFile(new URL(name, folder), 'utf8');
    const statements = source.replaceAll('--> statement-breakpoint', '').split(';').map(sql => sql.trim()).filter(Boolean);
    const transaction = await db.transaction('write');
    try {
      const applied = await transaction.execute({
        sql: 'SELECT 1 FROM hub_schema_migrations WHERE name=?', args: [name],
      });
      if (!applied.rows.length) {
        for (const sql of statements) await transaction.execute(sql);
        await transaction.execute({
          sql: 'INSERT INTO hub_schema_migrations(name) VALUES(?)', args: [name],
        });
        console.log('Applied ' + name);
      }
      await transaction.commit();
    } finally {
      transaction.close();
    }
  }
} finally {
  db.close();
}
