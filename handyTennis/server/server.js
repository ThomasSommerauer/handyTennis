const express = require('express');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '50mb' }));

// ----- DB-Pool -----
let pool;
(async () => {
  pool = await mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });
  console.log('✅ DB-Pool bereit');
})().catch(err => {
  console.error('❌ DB-Startfehler:', err);
  process.exit(1);
});

// ----- (Optional) Datei-Speicher wie gehabt -----
const dataDir = path.join(__dirname, 'sensor_data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

app.post('/save-data', (req, res) => {
  try {
    const { data, filename } = req.body;
    if (!data || !filename) return res.status(400).json({ error: 'Daten oder Dateiname fehlt' });
    const filePath = path.join(dataDir, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    console.log(`✅ Daten gespeichert: ${filePath}`);
    res.json({ success: true, message: 'Daten erfolgreich gespeichert', path: filePath });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Fehler beim Speichern' }); }
});

app.post('/save-csv', (req, res) => {
  try {
    const { data, filename } = req.body;
    if (!data || !filename) return res.status(400).json({ error: 'Daten oder Dateiname fehlt' });
    const filePath = path.join(dataDir, filename);
    fs.writeFileSync(filePath, data);
    console.log(`✅ CSV gespeichert: ${filePath}`);
    res.json({ success: true, message: 'CSV erfolgreich gespeichert', path: filePath });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Fehler beim Speichern' }); }
});

// ----- NEU: DB-API -----
// 1) Session anlegen (beim Start der Aufnahme)
app.post('/api/session', async (req, res) => {
  try {
    const { deviceName, platform, startedAt, filename, note } = req.body;

    // Device sichern (simple upsert)
    const [dsel] = await pool.query('SELECT id FROM device WHERE name = ? LIMIT 1', [deviceName || 'unknown']);
    let deviceId = dsel.length ? dsel[0].id : (await pool.query(
      'INSERT INTO device (name, platform) VALUES (?, ?)', [deviceName || 'unknown', platform || null]
    ))[0].insertId;

    const startMs = startedAt ?? Date.now();
    const [ins] = await pool.query(
      'INSERT INTO session (device_id, started_at, filename, note) VALUES (?, ?, ?, ?)',
      [deviceId, startMs, filename || null, note || null]
    );
    res.json({ success: true, sessionId: ins.insertId });
  } catch (e) {
    console.error('Fehler /api/session:', e);
    res.status(500).json({ error: 'DB-Fehler' });
  }
});

// 2) Samples in Bulk speichern
// Body: { sessionId, samples: [{timestamp,x,y,z}, ...], endedAt? }
app.post('/api/samples', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { sessionId, samples, endedAt } = req.body;
    if (!sessionId || !Array.isArray(samples) || samples.length === 0) {
      return res.status(400).json({ error: 'sessionId oder samples fehlen' });
    }

    await conn.beginTransaction();

    const batchSize = 1000;
    for (let i = 0; i < samples.length; i += batchSize) {
      const slice = samples.slice(i, i + batchSize);
      const values = slice.map(s => [sessionId, s.timestamp, s.x, s.y, s.z]);
      await conn.query('INSERT INTO sample (session_id, ts_ms, x, y, z) VALUES ?', [values]);
    }

    if (endedAt) {
      await conn.query('UPDATE session SET ended_at = ? WHERE id = ?', [endedAt, sessionId]);
    }

    await conn.commit();
    res.json({ success: true, inserted: samples.length });
  } catch (e) {
    await conn.rollback();
    console.error('Fehler /api/samples:', e);
    res.status(500).json({ error: 'DB-Fehler beim Speichern' });
  } finally {
    conn.release();
  }
});

// 3) Beispiel: letzte 100 Samples
app.get('/api/samples/:sessionId/latest', async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const [rows] = await pool.query(
      'SELECT ts_ms, x, y, z FROM sample WHERE session_id = ? ORDER BY ts_ms DESC LIMIT 100',
      [sessionId]
    );
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: 'DB-Fehler' }); }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server läuft auf Port ${PORT}`);
  console.log(`📁 Daten werden gespeichert in: ${path.join(__dirname, 'sensor_data')}`);
  console.log(`💾 DB-API bereit...`);
});
