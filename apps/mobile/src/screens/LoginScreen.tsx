import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { login, User } from '../api/auth';

interface Props {
  apiUrl: string;
  initialEmail?: string;
  notice?: string | null;
  onLoggedIn: (token: string, user: User) => void;
  onGoRegister: () => void;
}

export function LoginScreen({ apiUrl, initialEmail = '', notice, onLoggedIn, onGoRegister }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    const r = await login(apiUrl, { email, password });
    setLoading(false);
    if (r.ok) onLoggedIn(r.token, r.user);
    else setError(r.message);
  }

  return (
    <View style={styles.form}>
      <Text style={styles.heading}>Нэвтрэх</Text>
      {notice && <Text style={styles.notice}>{notice}</Text>}
      <TextInput
        style={styles.input}
        placeholder="И-мэйл"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        style={styles.input}
        placeholder="Нууц үг"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={[styles.button, loading && styles.disabled]} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Нэвтрэх</Text>}
      </Pressable>
      <Pressable onPress={onGoRegister}>
        <Text style={styles.link}>Бүртгэлгүй юу? Бүртгүүлэх</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', gap: 12 },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  notice: { color: '#166534', backgroundColor: '#dcfce7', padding: 10, borderRadius: 8 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: '#dc2626', fontSize: 15 },
  button: { backgroundColor: '#16a34a', borderRadius: 8, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: '#2563eb', textAlign: 'center', marginTop: 4 },
});
