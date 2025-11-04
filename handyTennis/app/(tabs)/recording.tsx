// handyTennis/app/(tabs)/recording.tsx
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { useSensorStorage } from '../../hooks/use-sensor-storage';

type Sample = { timestamp: number; x: number; y: number; z: number };

export default function RecordingScreen() {
  const [sensorData, setSensorData] = useState({ x: 0, y: 0, z: 0 });
  const [isRecording, setIsRecording] = useState(false);
  const [dataCount, setDataCount] = useState(0);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const recordedData = useRef<Sample[]>([]);

  const {
    saveData,
    saveCSVToMac,
    clearData,
    getDataCount,
    isSaving,
    filePath,
    createSession,
    uploadSamples,
  } = useSensorStorage();

  useEffect(() => {
    (async () => setDataCount(await getDataCount()))();
  }, [getDataCount]);

  useEffect(() => {
    let subscription: any;

    if (isRecording) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      setCurrentFileName(`accelerometer_${timestamp}.json`);

      subscription = Accelerometer.addListener((accelerometerData) => {
        setSensorData(accelerometerData);
        recordedData.current.push({
          timestamp: Date.now(),
          x: accelerometerData.x,
          y: accelerometerData.y,
          z: accelerometerData.z,
        });
        setDataCount(recordedData.current.length);
      });

      Accelerometer.setUpdateInterval(100); // 10 Hz
    } else {
      if (recordedData.current.length > 0) {
        (async () => {
          try {
            if (sessionId) {
              await uploadSamples(sessionId, recordedData.current, Date.now());
              console.log(`✅ ${recordedData.current.length} Samples in DB gespeichert (Session ${sessionId})`);
            } else {
              await saveAllData();
            }
          } catch (e) {
            console.error('DB-Upload fehlgeschlagen, speichere lokal:', e);
            await saveAllData();
          } finally {
            recordedData.current = [];
            setSessionId(null);
            setDataCount(await getDataCount());
          }
        })();
      }
    }

    return () => { if (subscription) subscription.remove(); };
  }, [isRecording]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveAllData = async () => {
    if (recordedData.current.length > 0 && !isSaving) {
      const filename = currentFileName ?? `accelerometer_${Date.now()}.json`;
      await saveData(recordedData.current);
      console.log(`✅ ${recordedData.current.length} Datenpunkte lokal gespeichert unter ${filename}`);
    }
  };

  const toggleRecording = async () => {
    if (isSaving) return;

    if (isRecording) {
      setIsRecording(false);
    } else {
      recordedData.current = [];
      setDataCount(0);
      setIsRecording(true);

      try {
        const filename = `accelerometer_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        const id = await createSession({ deviceName: 'iPhone von Michael', platform: 'iOS', filename });
        setSessionId(id);
      } catch (e) {
        console.warn('Session konnte nicht angelegt werden (DB offline?) → speichere lokal.', e);
      }
    }
  };

  const handleSaveCSVToMac = async () => {
    if (!isSaving && recordedData.current.length > 0) {
      await saveCSVToMac(recordedData.current);
      setDataCount(await getDataCount());
    }
  };

  const handleClear = async () => {
    if (!isSaving) {
      await clearData();
      recordedData.current = [];
      setDataCount(0);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sensor Daten Aufzeichnung</Text>

      <View style={styles.dataContainer}>
        <Text style={styles.label}>Aktuelle Werte:</Text>
        <Text style={styles.value}>X: {sensorData.x.toFixed(3)}</Text>
        <Text style={styles.value}>Y: {sensorData.y.toFixed(3)}</Text>
        <Text style={styles.value}>Z: {sensorData.z.toFixed(3)}</Text>
      </View>

      <Text style={styles.info}>Aufgezeichnete Datenpunkte: {dataCount}</Text>
      <Text style={styles.info}>{isRecording ? '🔴 Aufnahme läuft...' : 'Bereit für Aufnahme'}</Text>

      <View style={styles.buttonContainer}>
        <Button
          title={isRecording ? 'Aufnahme stoppen' : 'Aufnahme starten'}
          onPress={toggleRecording}
          color={isRecording ? '#ff4444' : '#4CAF50'}
          disabled={isSaving}
        />
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="CSV auf Mac speichern"
          onPress={handleSaveCSVToMac}
          disabled={dataCount === 0 || isRecording || isSaving}
          color="#2196F3"
        />
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="Daten löschen"
          onPress={handleClear}
          disabled={dataCount === 0 || isRecording || isSaving}
          color="#ff4444"
        />
      </View>

      {isSaving && <Text style={styles.saving}>💾 Speichere Daten...</Text>}
      {currentFileName && <Text style={styles.fileName}>Dateiname: {currentFileName}</Text>}
      {sessionId && <Text style={styles.fileName}>Session-ID: {sessionId}</Text>}
      {filePath && <Text style={styles.fileName}>Letzter Pfad: {filePath}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  dataContainer: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  label: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  value: { fontSize: 16, marginVertical: 5 },
  info: { fontSize: 14, color: '#666', marginBottom: 10, textAlign: 'center' },
  fileName: { textAlign: 'center', fontSize: 12, color: '#888', marginTop: 10 },
  buttonContainer: { marginVertical: 5 },
  saving: { textAlign: 'center', marginTop: 10, color: '#4CAF50', fontStyle: 'italic' },
});
