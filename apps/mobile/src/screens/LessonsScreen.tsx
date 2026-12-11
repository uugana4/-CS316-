import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getLessons, LessonSummary } from '../api/lessons';

interface Props {
  apiUrl: string;
  token: string;
  onOpen: (id: number) => void;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Хичээлийн жагсаалт (US-06)
export function LessonsScreen({ apiUrl, token, onOpen, onBack, onUnauthorized }: Props) {
  const [items, setItems] = useState<LessonSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getLessons(apiUrl, token).then((r) => {
      if (!alive) return;
      if (r.ok) setItems(r.data);
      else if (r.unauthorized) onUnauthorized();
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, [apiUrl, token, onUnauthorized]);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Хичээлүүд</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !items ? (
        <ActivityIndicator />
      ) : items.length === 0 ? (
        <Text>Одоогоор хичээл алга</Text>
      ) : (
        <FlatList
          style={styles.list}
          data={items}
          keyExtractor={(l) => String(l.id)}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => onOpen(item.id)}>
              <Text style={styles.label}>{item.title}</Text>
              <Text style={item.credited ? styles.done : styles.meta}>
                {item.credited ? '✓ Кредит авсан' : `${item.questionCount} асуулт · +${item.creditReward} кредит`}
              </Text>
            </Pressable>
          )}
        />
      )}
      <Pressable style={styles.secondary} onPress={onBack}>
        <Text>Нүүр рүү буцах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  list: { maxHeight: 420, backgroundColor: '#fff', borderRadius: 10 },
  row: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#eee', gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  meta: { color: '#666' },
  done: { color: '#15803d', fontWeight: '600' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
