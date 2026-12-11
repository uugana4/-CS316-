import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getOffers, Offer } from '../api/offers';
import { formatUbDate } from '../history';

interface Props {
  apiUrl: string;
  token: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Хэрэглэгчид харагдах урамшуулал (US-10). «Авах» нь US-11-д.
export function OffersScreen({ apiUrl, token, onBack, onUnauthorized }: Props) {
  const [items, setItems] = useState<Offer[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getOffers(apiUrl, token).then((r) => {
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
      <Text style={styles.title}>Урамшуулал</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !items ? (
        <ActivityIndicator />
      ) : items.length === 0 ? (
        <Text>Одоогоор урамшуулал алга</Text>
      ) : (
        <FlatList
          style={styles.list}
          data={items}
          keyExtractor={(o) => String(o.id)}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.label}>{item.title}</Text>
              <Text>
                {item.storeName} · {item.description}
              </Text>
              <Text style={styles.meta}>
                {item.creditCost} кредит · {item.quantityLeft} үлдсэн · {formatUbDate(item.validUntil)} хүртэл
              </Text>
            </View>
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
  list: { maxHeight: 460, backgroundColor: '#fff', borderRadius: 10 },
  row: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#eee', gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  meta: { color: '#666' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
