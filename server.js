const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'testdb',
});

// Check if setup has been completed
async function isSetupComplete() {
  try {
    const result = await pool.query("SELECT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name = 'users')");
    if (!result.rows[0].exists) return false;
    const users = await pool.query('SELECT COUNT(*) FROM users');
    return parseInt(users.rows[0].count) > 0;
  } catch {
    return false;
  }
}

// Setup page
app.get('/setup', async (req, res) => {
  const done = await isSetupComplete();
  if (done) return res.redirect('/');
  res.send(`
    <html>
    <head><title>Setup</title></head>
    <body>
      <h1>Initial Setup</h1>
      <form method="POST" action="/setup">
        <label>Admin Username: <input name="username" required></label><br>
        <label>Admin Password: <input name="password" type="password" required></label><br>
        <button type="submit">Create Admin</button>
      </form>
    </body>
    </html>
  `);
});

app.post('/setup', async (req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'admin',
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await pool.query('INSERT INTO users (username, password) VALUES ($1, $2)', [req.body.username, req.body.password]);
    res.redirect('/');
  } catch (err) {
    res.status(500).send(`Setup failed: ${err.message}`);
  }
});

// Main page — redirects to setup if not configured
app.get('/', async (req, res) => {
  const done = await isSetupComplete();
  if (!done) return res.redirect('/setup');
  res.send(`
    <html>
    <head><title>Auth Installer Test</title></head>
    <body>
      <h1>Sovereign Auth Installer Test</h1>
      <p>Setup complete. App is running.</p>
    </body>
    </html>
  `);
});

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', setupComplete: await isSetupComplete() });
  } catch {
    res.status(503).json({ status: 'unhealthy' });
  }
});

app.listen(port, () => console.log(`Listening on port ${port}`));
