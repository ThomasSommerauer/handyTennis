import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { useSensorStorage } from '../../hooks/use-sensor-storage';

export default function SensorScreen() {
  const [sensorData, setSensorData] = useState({ x: 0, y: 0, z: 0 });
  const [isRecording, setIsRecording] = useState(false);
  const [dataCount, setDataCount] = useState(0);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const recordedData = useRef<Array<{ timestamp: number; x: number; y: number; z: number }>>([]);

  const {
    saveData,
    saveToMac,
    saveCSVToMac,
    clearData,
    getDataCount,
    isSaving,
    filePath,
  } = useSensorStorage();

  // Initiale Datenpunktanzahl beim Laden abrufen
  useEffect(() => {
    loadCount();
  }, []);

  const loadCount = async () => {
    const count = await getDataCount();
    setDataCount(count);
  };

  useEffect(() => {
    let subscription: any;

    if (isRecording) {
      // Neuen Dateinamen für aktuelle Session generieren
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      setCurrentFileName(`accelerometer_${timestamp}.json`);

      // Sensor-Listener aktivieren
      subscription = Accelerometer.addListener((accelerometerData) => {
        setSensorData(accelerometerData);

        // Messwert im Speicher ablegen
        recordedData.current.push({
          timestamp: Date.now(),
          x: accelerometerData.x,
          y: accelerometerData.y,
          z: accelerometerData.z,
        });

        // Zähler erhöhen
        setDataCount(recordedData.current.length);
      });

      // 100 ms = 10 Messungen/Sekunde
      Accelerometer.setUpdateInterval(100);
    } else {
      // Wenn Aufnahme beendet wurde → Daten speichern
      if (recordedData.current.length > 0) {
        saveAllData();
      }
    }

    // Cleanup beim Stoppen oder unmounten
    return () => {
      if (subscription) subscription.remove();
    };
  }, [isRecording]);

  // Gesammelte Daten endgültig speichern
  const saveAllData = async () => {
    if (recordedData.current.length > 0 && !isSaving) {
      const filename = currentFileName ?? `accelerometer_${Date.now()}.json`;
      await saveData(recordedData.current, filename);
      console.log(`✅ ${recordedData.current.length} Datenpunkte gespeichert unter ${filename}`);
      recordedData.current = [];
      await loadCount();
    }
  };

  // Aufnahme starten oder stoppen
  const toggleRecording = () => {
    if (isSaving) return; // blockieren während Speicherung

    if (isRecording) {
      setIsRecording(false);
    } else {
      recordedData.current = [];
      setDataCount(0);
      setIsRecording(true);
    }
  };

  // JSON auf Mac speichern
  const handleSaveToMac = async () => {
    if (!isSaving) {
      await saveToMac();
      await loadCount();
    }
  };

  // CSV auf Mac speichern
  const handleSaveCSVToMac = async () => {
    if (!isSaving) {
      await saveCSVToMac();
      await loadCount();
    }
  };

  // Alle gespeicherten Daten löschen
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
      <Text style={styles.info}>
        {isRecording ? '🔴 Aufnahme läuft...' : 'Bereit für Aufnahme'}
      </Text>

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
          title="Auf Mac speichern (JSON)"
          onPress={handleSaveToMac}
          disabled={dataCount === 0 || isRecording || isSaving}
          color="#2196F3"
        />
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="Auf Mac speichern (CSV)"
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

      {currentFileName && (
        <Text style={styles.fileName}>Dateiname: {currentFileName}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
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
  label: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  value: {
    fontSize: 16,
    marginVertical: 5,
  },
  info: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    textAlign: 'center',
  },
  fileName: {
    textAlign: 'center',
    fontSize: 12,
    color: '#888',
    marginTop: 10,
  },
  buttonContainer: {
    marginVertical: 5,
  },
  saving: {
    textAlign: 'center',
    marginTop: 10,
    color: '#4CAF50',
    fontStyle: 'italic',
  },
});
