// ganz oben bei den Imports:
import Constants from 'expo-constants';

const getServerUrl = () => {
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const host = debuggerHost.split(':')[0];
    return `http://${host}:3000`;
  }
  return 'http://localhost:3000';
};

// ... im Hook:
const createSession = useCallback(async (meta?: {deviceName?: string; platform?: string; filename?: string; note?: string}) => {
  const serverUrl = getServerUrl();
  const resp = await fetch(`${serverUrl}/api/session`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      deviceName: meta?.deviceName ?? 'Michael Phone',
      platform: meta?.platform ?? 'iOS',
      startedAt: Date.now(),
      filename: meta?.filename ?? null,
      note: meta?.note ?? null
    })
  });
  if (!resp.ok) throw new Error('Session-Anlage fehlgeschlagen');
  const json = await resp.json();
  return json.sessionId as number;
}, []);

const uploadSamples = useCallback(async (sessionId: number, samples: SensorData[], endedAt?: number) => {
  const serverUrl = getServerUrl();
  const resp = await fetch(`${serverUrl}/api/samples`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ sessionId, samples, endedAt })
  });
  if (!resp.ok) throw new Error('Samples-Upload fehlgeschlagen');
  return await resp.json();
}, []);

// ... am Ende im return hinzufügen:
return {
  saveData, saveCSVToMac, getDataCount, clearData, isSaving, filePath,
  createSession, uploadSamples
};
