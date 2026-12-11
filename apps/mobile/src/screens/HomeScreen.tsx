import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { User } from '../api/auth';
import { CreditSummary, getCredits } from '../api/credits';

const ROLE_LABEL: Record<string, string> = { USER: 'Хэрэглэгч', CLUB: 'Клуб', STORE: 'Дэлгүүр', ADMIN: 'Админ' };

interface Props {
  user: User;
  apiUrl: string;
  token: string;
  onLogout: () => void;
  onWalk: () => void;
  onHistory: () => void;
  onLessons: () => void;
  onLogins: () => void;
  onOffers: () => void;
  onUnauthorized: () => void;
}

// Нүүр дэлгэц: үлдэгдэл ба өнөөдрийн хязгаар (US-04)
export function HomeScreen({
  user,
  apiUrl,
  token,
  onLogout,
  onWalk,
  onHistory,
  onLessons,
  onLogins,
  onOffers,
  onUnauthorized,
}: Props) {
  const [credits, setCredits] = useState<CreditSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true; // дэлгэц хаагдсаны дараа ирсэн хариугаар state өөрчлөхгүй
    getCredits(apiUrl, token).then((r) => {
      if (!alive) return;
      if (r.ok) setCredits(r.data);
      else if (r.unauthorized) onUnauthorized();
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, [apiUrl, token, onUnauthorized]);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Сайн байна уу, {user.displayName}!</Text>
      <Text>
        {user.email} · {ROLE_LABEL[user.role] ?? user.role}
      </Text>
      {credits ? (
        <View style={styles.card}>
          <Text style={styles.balance}>{credits.balance} кредит</Text>
          <Text>
            Өнөөдөр: {credits.today.earned} авсан · {credits.today.remaining} үлдсэн
          </Text>
          <Text>Алхмаар өнөөдөр дахиад {credits.today.stepRemaining} кредит авах боломжтой</Text>
        </View>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <ActivityIndicator />
      )}
      <Pressable style={styles.walk} onPress={onWalk}>
        <Text style={styles.walkText}>Алхалт эхлүүлэх</Text>
      </Pressable>
      <Pressable style={styles.history} onPress={onOffers}>
        <Text style={styles.historyText}>Урамшуулал</Text>
      </Pressable>
      <Pressable style={styles.history} onPress={onLessons}>
        <Text style={styles.historyText}>Хичээлүүд</Text>
      </Pressable>
      <Pressable style={styles.history} onPress={onHistory}>
        <Text style={styles.historyText}>Гүйлгээний түүх</Text>
      </Pressable>
      <Pressable style={styles.history} onPress={onLogins}>
        <Text style={styles.historyText}>Нэвтрэх түүх</Text>
      </Pressable>
      <Pressable style={styles.logout} onPress={onLogout}>
        <Text style={styles.logoutText}>Гарах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 8 },
  title: { fontSize: 20, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 14, gap: 4, marginTop: 4 },
  balance: { fontSize: 28, fontWeight: '700', color: '#15803d' },
  error: { color: '#dc2626' },
  walk: { marginTop: 8, backgroundColor: '#16a34a', borderRadius: 8, padding: 14, alignItems: 'center' },
  walkText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  history: { borderWidth: 1, borderColor: '#16a34a', borderRadius: 8, padding: 12, alignItems: 'center' },
  historyText: { color: '#15803d', fontSize: 15, fontWeight: '600' },
  logout: { marginTop: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
  logoutText: { fontSize: 15 },
});
