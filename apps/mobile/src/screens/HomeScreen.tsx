import { Pressable, StyleSheet, Text, View } from 'react-native';
import { User } from '../api/auth';

const ROLE_LABEL: Record<string, string> = { USER: 'Хэрэглэгч', CLUB: 'Клуб', STORE: 'Дэлгүүр', ADMIN: 'Админ' };

// Түр нүүр дэлгэц. Үлдэгдэл, өдрийн хязгаар US-04-т нэмэгдэнэ.
export function HomeScreen({ user, onLogout }: { user: User; onLogout: () => void }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Сайн байна уу, {user.displayName}!</Text>
      <Text>
        {user.email} · {ROLE_LABEL[user.role] ?? user.role}
      </Text>
      <Pressable style={styles.logout} onPress={onLogout}>
        <Text style={styles.logoutText}>Гарах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 8 },
  title: { fontSize: 20, fontWeight: '700' },
  logout: { marginTop: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
  logoutText: { fontSize: 15 },
});
