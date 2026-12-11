import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Pedometer } from 'expo-sensors';
import { finishSession, startSession } from '../api/steps';
import { describeFinish, finalSteps } from '../walk';

type Phase = 'ready' | 'busy' | 'walking' | 'done';

interface Props {
  apiUrl: string;
  token: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Алхалтын сесс (US-03): хугацааг сервер хэмжинэ, апп зөвхөн алхмыг тоолно
export function WalkScreen({ apiUrl, token, onBack, onUnauthorized }: Props) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [steps, setSteps] = useState(0);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState('');
  const sub = useRef<{ remove: () => void } | null>(null);
  const startedAt = useRef<Date | null>(null); // утасны цагаар — алхам тоологчийн бүртгэлтэй ижил цаг

  // Дэлгэцээс гарахад тоолуурыг зогсооно
  useEffect(() => () => sub.current?.remove(), []);

  async function begin() {
    setMessage(null);
    setPhase('busy');
    try {
      if (!(await Pedometer.isAvailableAsync())) {
        setMessage('Энэ төхөөрөмжид алхам тоологч алга');
        return setPhase('ready');
      }
      if (!(await Pedometer.requestPermissionsAsync()).granted) {
        setMessage('Алхам тоолох зөвшөөрөл олгогдоогүй байна');
        return setPhase('ready');
      }
    } catch {
      setMessage('Алхам тоологчийг ажиллуулж чадсангүй');
      return setPhase('ready');
    }
    const r = await startSession(apiUrl, token);
    if (!r.ok) {
      if (r.unauthorized) return onUnauthorized();
      setMessage(r.message);
      return setPhase('ready');
    }
    setSessionId(r.data.id);
    setSteps(0);
    startedAt.current = new Date();
    sub.current = Pedometer.watchStepCount((e) => setSteps(e.steps));
    setPhase('walking');
  }

  async function finish() {
    if (sessionId === null) return;
    sub.current?.remove(); // тоолуурыг зогсооно; илгээж чадаагүй бол алхмын тоо хадгалагдсаар
    sub.current = null;
    setPhase('busy');
    // iOS: дэлгэц түгжигдсэн хооронд алхсан алхмыг системийн бүртгэлээс нөхнө (#33)
    const total = await finalSteps(Platform.OS, steps, startedAt.current ?? new Date(), new Date(), Pedometer);
    setSteps(total);
    const r = await finishSession(apiUrl, token, sessionId, total);
    if (!r.ok) {
      if (r.unauthorized) return onUnauthorized();
      setMessage(r.message);
      return setPhase('walking');
    }
    setResult(describeFinish(r.data));
    setPhase('done');
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Алхалт</Text>
      {phase === 'ready' && (
        <>
          <Text>Эхлүүлээд утсаа биедээ авч алхаарай. 1000 алхам = 1 кредит.</Text>
          <Pressable style={styles.primary} onPress={begin}>
            <Text style={styles.primaryText}>Эхлүүлэх</Text>
          </Pressable>
        </>
      )}
      {phase === 'busy' && <ActivityIndicator size="large" />}
      {phase === 'walking' && (
        <>
          <Text style={styles.steps}>{steps}</Text>
          <Text style={styles.center}>алхам</Text>
          <Pressable style={styles.primary} onPress={finish}>
            <Text style={styles.primaryText}>{message ? 'Дахин илгээх' : 'Дуусгах'}</Text>
          </Pressable>
        </>
      )}
      {phase === 'done' && <Text style={styles.result}>{result}</Text>}
      {phase !== 'done' && message && <Text style={styles.error}>{message}</Text>}
      {phase !== 'busy' && (
        <Pressable style={styles.secondary} onPress={onBack}>
          <Text>Нүүр рүү буцах</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  steps: { fontSize: 56, fontWeight: '700', textAlign: 'center', color: '#15803d' },
  center: { textAlign: 'center' },
  primary: { backgroundColor: '#16a34a', borderRadius: 8, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  result: { fontSize: 18, fontWeight: '600' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
