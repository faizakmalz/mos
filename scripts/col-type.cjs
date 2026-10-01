const { Client } = require('pg');
(async () => {
  const c = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: 'postgres', database: 'managementos' });
  await c.connect();
  const r = await c.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name='roles' AND column_name='permissions'"
  );
  console.log(r.rows);
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });