// Guard for destructive commands (reset). Refuses unless the database is local and NODE_ENV is not production.
import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, '../../../.env'), quiet: true });

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const url = process.env.DATABASE_URL;

if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') {
  console.error(
    'Refusing: NODE_ENV=production. Destructive database commands are development-only.',
  );
  process.exit(1);
}
const host = new URL(url).hostname;
if (!LOCAL_HOSTS.has(host)) {
  console.error(
    `Refusing: database host "${host}" is not local. Destructive commands only run against localhost.`,
  );
  process.exit(1);
}
console.log(`OK: local development database at ${host}.`);
