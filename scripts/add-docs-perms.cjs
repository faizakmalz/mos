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
  const r = await c.query('SELECT id, name, permissions FROM roles WHERE workspace_id = $1', [ws]);
  for (const row of r.rows) {
    let perms = row.permissions;
    const add = ['docs.create', 'docs.read', 'docs.update', 'docs.delete'];
    if (row.name === 'Viewer') {
      add.splice(0, 4, 'docs.read');
    }
    for (const p of add) {
      if (!perms.includes(p)) perms.push(p);
    }
    await c.query('UPDATE roles SET permissions = $1 WHERE id = $2', [JSON.stringify(perms), row.id]);
    console.log(`Updated ${row.name} -> ${perms.length} perms`);
  }
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});