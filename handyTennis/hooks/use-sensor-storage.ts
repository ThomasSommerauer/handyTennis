import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import Constants from 'expo-constants';

interface SensorData {
  timestamp: number;
  x: number;
  y: number;
  z: number;
}

// ✅ Server-URL automatisch ermitteln (funktioniert mit Expo im LAN)
const getServerUrl = () => {
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const host = debuggerHost.split(':')[0];
    return `http://${host}:3000`;
  }
  return 'http://localhost:3000'; // Fallback
};

export const useSensorStorage = () => {
  const [isSaving, setIsSaving] = useState(false);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [dataCount, setDataCount] = useState(0);

  // 🧩 Hilfsfunktion: Dateiname automatisch generieren
  const getFileName = () => {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toISOString().split('T')[1].split('.')[0].replace(/:/g, '-');
    return `sensor_data_${dateStr}_${timeStr}.json`;
  };

  // 💾 JSON direkt auf dem Mac speichern
  const saveData = useCallback(async (data: SensorData[]) => {
    try {
      setIsSaving(true);

      if (!data || data.length === 0) {
        Alert.alert('Info', 'Keine Sensordaten vorhanden.');
        return;
      }

      const filename = getFileName();
      const serverUrl = getServerUrl();

      console.log(`📡 Sende Sensordaten an: ${serverUrl}/save-data`);
      console.log(`💾 Datei: ${filename}`);

      const response = await fetch(`${serverUrl}/save-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data,
          filename,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Erfolgreich auf Mac gespeichert:', result.path);
        setFilePath(result.path);
        setDataCount(data.length);
        Alert.alert('Erfolg', `Daten wurden auf dem Mac gespeichert:\n${result.path}`);
      } else {
        throw new Error(`Server-Fehler (${response.status})`);
      }
    } catch (error) {
      console.error('❌ Fehler beim Speichern auf dem Mac:', error);
      Alert.alert(
        'Fehler',
        'Konnte nicht auf dem Mac speichern.\n\nBitte überprüfe:\n- Der Server läuft (node server.js)\n- Handy und Mac sind im gleichen WLAN'
      );
    } finally {
      setIsSaving(false);
    }
  }, []);

  // 🔁 CSV-Version direkt auf Mac speichern
  const saveCSVToMac = useCallback(async (data: SensorData[]) => {
    try {
      if (!data || data.length === 0) {
        Alert.alert('Info', 'Keine Sensordaten vorhanden.');
        return;
      }

      const csvFilename = getFileName().replace('.json', '.csv');
      const serverUrl = getServerUrl();

      // CSV erzeugen
      let csv = 'Timestamp,X,Y,Z\n';
      data.forEach((item: SensorData) => {
        const date = new Date(item.timestamp).toISOString();
        csv += `${date},${item.x},${item.y},${item.z}\n`;
      });

      console.log(`📡 Sende CSV an: ${serverUrl}/save-csv`);
      console.log(`💾 Datei: ${csvFilename}`);

      const response = await fetch(`${serverUrl}/save-csv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: csv,
          filename: csvFilename,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ CSV erfolgreich auf Mac gespeichert:', result.path);
        setFilePath(result.path);
        Alert.alert('Erfolg', `CSV wurde auf dem Mac gespeichert:\n${result.path}`);
      } else {
        throw new Error(`Server-Fehler (${response.status})`);
      }
    } catch (error) {
      console.error('❌ Fehler beim CSV-Speichern auf dem Mac:', error);
      Alert.alert(
        'Fehler',
        'Konnte CSV nicht auf dem Mac speichern.\n\nBitte überprüfe:\n- Der Server läuft\n- Handy und Mac sind im gleichen WLAN'
      );
    }
  }, []);

  // 🔢 Anzahl der letzten gespeicherten Datenpunkte zurückgeben
  const getDataCount = useCallback(async () => {
    return dataCount;
  }, [dataCount]);

  // 🧹 Zähler und Pfad zurücksetzen
  const clearData = useCallback(async () => {
    setDataCount(0);
    setFilePath(null);
  }, []);

  return {
    saveData,       // 🔥 JSON auf Mac speichern
    saveCSVToMac,   // 🔁 CSV auf Mac speichern
    getDataCount,   // 🔢 Anzahl gespeicherter Daten
    clearData,      // 🧹 Reset
    isSaving,       // ⏳ Ladezustand
    filePath,       // 📁 Letzter Speicherpfad
  };
};
