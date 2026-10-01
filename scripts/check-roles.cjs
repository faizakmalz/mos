const { Client } = require('pg');

(async () => {
  const c = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'managementos',
  });
  await c.connect();
  const ws = '8112d617-d631-4cef-b4b8-cf073bc98629';
  const r = await c.query('SELECT id, name, permissions FROM roles WHERE workspace_id = $1 ORDER BY name', [ws]);
  for (const row of r.rows) {
    console.log(row.name, JSON.stringify(row.permissions));
  }
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});