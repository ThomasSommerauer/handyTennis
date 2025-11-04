import { useCallback, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';

// Wenn dein Handy den Server nicht findet, setze hier DEINE MAC-IP hart ein:
const getServerUrl = () => {
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const host = debuggerHost.split(':')[0];
    return `http://${host}:3000`;
  }
  // 🔧 Fallback (wenn Expo kein hostUri liefert):
  return 'http://172.31.182.45:3000'; // <— ggf. anpassen an deine IP!
};

export type SensorData = {
  timestamp: number;
  x: number;
  y: number;
  z: number;
};

export function useSensorStorage() {
  const [isSaving, setIsSaving] = useState(false);
  const [filePath, setFilePath] = useState<string | null>(null);

  const getDataCount = useCallback(async () => {
    const dir = FileSystem.documentDirectory + 'sensor_data/';
    const dirInfo = await FileSystem.getInfoAsync(dir);
    if (!dirInfo.exists) return 0;
    const files = await FileSystem.readDirectoryAsync(dir);
    return files.length;
  }, []);

  const saveData = useCallback(async (data: SensorData[]) => {
    setIsSaving(true);
    try {
      const dir = FileSystem.documentDirectory + 'sensor_data/';
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      const filename = `accelerometer_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const path = dir + filename;
      await FileSystem.writeAsStringAsync(path, JSON.stringify(data, null, 2));
      setFilePath(path);
      console.log('✅ Lokal gespeichert:', path);
      return path;
    } catch (e) {
      console.error('Fehler beim Speichern:', e);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveCSVToMac = useCallback(async (data: SensorData[]) => {
    try {
      const csv = data
        .map((d) => `${d.timestamp},${d.x},${d.y},${d.z}`)
        .join('\n');
      const dir = FileSystem.documentDirectory + 'sensor_data/';
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      const filename = `accelerometer_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
      const path = dir + filename;
      await FileSystem.writeAsStringAsync(path, csv);
      console.log('✅ CSV gespeichert:', path);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      return path;
    } catch (e) {
      console.error('CSV-Speicherfehler:', e);
    }
  }, []);

  const clearData = useCallback(async () => {
    const dir = FileSystem.documentDirectory + 'sensor_data/';
    const dirInfo = await FileSystem.getInfoAsync(dir);
    if (!dirInfo.exists) return;
    const files = await FileSystem.readDirectoryAsync(dir);
    for (const file of files) {
      await FileSystem.deleteAsync(dir + file);
    }
    console.log('🗑️ Lokale Daten gelöscht');
  }, []);

  // -----------------------------
  // 🔹 API: Session anlegen
  // -----------------------------
  const createSession = useCallback(
    async (meta?: {
      deviceName?: string;
      platform?: string;
      filename?: string;
      note?: string;
    }) => {
      const serverUrl = getServerUrl();
      console.log('➡️ createSession @', serverUrl);

      const resp = await fetch(`${serverUrl}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceName: meta?.deviceName ?? 'Michael Phone',
          platform: meta?.platform ?? 'iOS',
          startedAt: Date.now(),
          filename: meta?.filename ?? null,
          note: meta?.note ?? null,
        }),
      });

      if (!resp.ok) {
        const err = await resp.text();
        throw new Error('Session-Anlage fehlgeschlagen: ' + err);
      }
      const json = await resp.json();
      console.log('✅ Session-ID:', json.sessionId);
      return json.sessionId as number;
    },
    []
  );

  // -----------------------------
  // 🔹 API: Samples hochladen
  // -----------------------------
  const uploadSamples = useCallback(
    async (sessionId: number, samples: SensorData[], endedAt?: number) => {
      const serverUrl = getServerUrl();
      console.log(`➡️ Upload ${samples.length} samples → ${serverUrl}`);

      const resp = await fetch(`${serverUrl}/api/samples`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, samples, endedAt }),
      });

      if (!resp.ok) {
        const err = await resp.text();
        throw new Error('Samples-Upload fehlgeschlagen: ' + err);
      }

      const json = await resp.json();
      console.log('✅ Upload erfolgreich:', json);
      return json;
    },
    []
  );

  return {
    saveData,
    saveCSVToMac,
    getDataCount,
    clearData,
    isSaving,
    filePath,
    createSession,
    uploadSamples,
  };
}
