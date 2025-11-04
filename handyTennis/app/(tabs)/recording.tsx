const [sessionId, setSessionId] = useState<number | null>(null);

const { 
  saveData, saveToMac, saveCSVToMac, clearData, getDataCount, isSaving, filePath,
  createSession, uploadSamples
} = useSensorStorage();

// Aufnahme starten
const toggleRecording = async () => {
  if (isSaving) return;

  if (isRecording) {
    // STOP
    setIsRecording(false);
  } else {
    // START
    recordedData.current = [];
    setDataCount(0);
    setIsRecording(true);

    // Session anlegen
    try {
      const filename = `accelerometer_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const id = await createSession({ deviceName: 'iPhone von Michael', platform: 'iOS', filename });
      setSessionId(id);
    } catch (e) {
      console.warn('Session konnte nicht angelegt werden:', e);
    }
  }
};

// Save bei Stop
useEffect(() => {
  let subscription: any;
  if (isRecording) {
    // ... dein bestehender Code (Listener, push in recordedData.current)
  } else {
    // Aufnahme beendet → in DB hochladen
    if (recordedData.current.length > 0) {
      (async () => {
        try {
          if (sessionId) {
            await uploadSamples(sessionId, recordedData.current, Date.now());
            console.log(`✅ ${recordedData.current.length} Samples in DB gespeichert (Session ${sessionId})`);
          } else {
            // Fallback: alte Dateispeicherung
            await saveAllData();
          }
        } catch (e) {
          console.error('DB-Upload fehlgeschlagen, speichere lokal als JSON:', e);
          await saveAllData(); // Fallback
        } finally {
          recordedData.current = [];
          await loadCount();
          setSessionId(null);
        }
      })();
    }
  }
  return () => { if (subscription) subscription.remove(); };
}, [isRecording]);
