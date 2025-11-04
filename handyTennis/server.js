const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json({ limit: '50mb' }));

// Ordner für gespeicherte Daten erstellen
const dataDir = path.join(__dirname, 'sensor_data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

// Endpunkt zum Speichern der Daten
app.post('/save-data', (req, res) => {
  try {
    const { data, filename } = req.body;
    
    if (!data || !filename) {
      return res.status(400).json({ error: 'Daten oder Dateiname fehlt' });
    }

    const filePath = path.join(dataDir, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    
    console.log(`✅ Daten gespeichert: ${filePath}`);
    res.json({ 
      success: true, 
      message: 'Daten erfolgreich gespeichert',
      path: filePath 
    });
  } catch (error) {
    console.error('Fehler beim Speichern:', error);
    res.status(500).json({ error: 'Fehler beim Speichern' });
  }
});

// Endpunkt zum Speichern als CSV
app.post('/save-csv', (req, res) => {
  try {
    const { data, filename } = req.body;
    
    if (!data || !filename) {
      return res.status(400).json({ error: 'Daten oder Dateiname fehlt' });
    }

    const filePath = path.join(dataDir, filename);
    fs.writeFileSync(filePath, data);
    
    console.log(`✅ CSV gespeichert: ${filePath}`);
    res.json({ 
      success: true, 
      message: 'CSV erfolgreich gespeichert',
      path: filePath 
    });
  } catch (error) {
    console.error('Fehler beim Speichern:', error);
    res.status(500).json({ error: 'Fehler beim Speichern' });
  }
});

// Server starten
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server läuft auf Port ${PORT}`);
  console.log(`📁 Daten werden gespeichert in: ${dataDir}`);
  console.log(`💾 Bereit zum Empfangen von Sensordaten...`);
});