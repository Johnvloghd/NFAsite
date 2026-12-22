// Cria as tabelas da NFA no PostgreSQL (idempotente).
// Uso: DATABASE_URL=postgresql://... npm run db:init
// Obs.: o site também cria as tabelas sozinho na primeira consulta;
// este script é opcional, para preparar o banco antes do deploy.
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Defina DATABASE_URL antes de rodar: DATABASE_URL=postgresql://... npm run db:init');
  process.exit(1);
}
const schema = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'schema.sql'), 'utf8');
const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
const client = new pg.Client({ connectionString: url, ssl: isLocal ? undefined : { rejectUnauthorized: false } });
await client.connect();
await client.query(schema);
await client.end();
console.log('Tabelas da NFA prontas.');
