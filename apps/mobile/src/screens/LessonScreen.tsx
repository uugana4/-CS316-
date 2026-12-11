import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getLesson, LessonDetail, submitAttempt } from '../api/lessons';
import { describeAttempt } from '../quiz';

interface Props {
  apiUrl: string;
  token: string;
  lessonId: number;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Хичээл унших ба тест өгөх (US-06/07)
export function LessonScreen({ apiUrl, token, lessonId, onBack, onUnauthorized }: Props) {
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; passed: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getLesson(apiUrl, token, lessonId).then((r) => {
      if (!alive) return;
      if (r.ok) {
        setLesson(r.data);
        setAnswers(r.data.questions.map(() => null));
      } else if (r.unauthorized) onUnauthorized();
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, [apiUrl, token, lessonId, onUnauthorized]);

  function choose(q: number, o: number) {
    if (result) return; // илгээсний дараа хариултыг өөрчлөхгүй
    setAnswers((prev) => prev.map((a, i) => (i === q ? o : a)));
  }

  async function submit() {
    if (!lesson || answers.some((a) => a === null)) return;
    setBusy(true);
    setError(null);
    const r = await submitAttempt(apiUrl, token, lesson.id, answers as number[]);
    setBusy(false);
    if (!r.ok) {
      if (r.unauthorized) return onUnauthorized();
      return setError(r.message);
    }
    setResult({ text: describeAttempt(r.data, lesson.credited), passed: r.data.passed });
    if (r.data.creditsAwarded > 0) setLesson({ ...lesson, credited: true });
  }

  function retry() {
    if (!lesson) return;
    setResult(null);
    setAnswers(lesson.questions.map(() => null));
  }

  if (!lesson) {
    return (
      <View style={styles.box}>
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator />}
        <Pressable style={styles.secondary} onPress={onBack}>
          <Text>Хичээлүүд рүү буцах</Text>
        </Pressable>
      </View>
    );
  }

  const allAnswered = answers.length > 0 && answers.every((a) => a !== null);

  return (
    <View style={styles.box}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{lesson.title}</Text>
        <Text style={styles.body}>{lesson.body}</Text>
        {lesson.credited && !result && (
          <Text style={styles.note}>Энэ хичээлээр кредит авсан. Дахин өгч болно, кредит нэмэгдэхгүй.</Text>
        )}
        {lesson.questions.map((q, qi) => (
          <View key={q.id} style={styles.question}>
            <Text style={styles.qText}>
              {qi + 1}. {q.question}
            </Text>
            {q.options.map((opt, oi) => (
              <Pressable
                key={oi}
                style={[styles.option, answers[qi] === oi && styles.selected]}
                onPress={() => choose(qi, oi)}
              >
                <Text>{opt}</Text>
              </Pressable>
            ))}
          </View>
        ))}
        {result && <Text style={[styles.result, !result.passed && styles.failed]}>{result.text}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
      {busy ? (
        <ActivityIndicator />
      ) : result ? (
        !result.passed && (
          <Pressable style={styles.primary} onPress={retry}>
            <Text style={styles.primaryText}>Дахин оролдох</Text>
          </Pressable>
        )
      ) : (
        <Pressable style={[styles.primary, !allAnswered && styles.disabled]} onPress={submit} disabled={!allAnswered}>
          <Text style={styles.primaryText}>Хариулт илгээх</Text>
        </Pressable>
      )}
      <Pressable style={styles.secondary} onPress={onBack}>
        <Text>Хичээлүүд рүү буцах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 10 },
  scroll: { maxHeight: 520 },
  content: { gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  note: { color: '#15803d' },
  question: { backgroundColor: '#fff', borderRadius: 10, padding: 12, gap: 6 },
  qText: { fontSize: 15, fontWeight: '600' },
  option: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  selected: { borderColor: '#16a34a', backgroundColor: '#dcfce7' },
  result: { fontSize: 18, fontWeight: '700', color: '#15803d' },
  failed: { color: '#dc2626' },
  error: { color: '#dc2626' },
  primary: { backgroundColor: '#16a34a', borderRadius: 8, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.4 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
