import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { register, User } from '../api/auth';

interface Props {
  apiUrl: string;
  onRegistered: (user: User) => void;
  onGoLogin: () => void;
}

export function RegisterScreen({ apiUrl, onRegistered, onGoLogin }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    const r = await register(apiUrl, { email, password, displayName });
    setLoading(false);
    if (r.ok) onRegistered(r.user);
    else setError(r.message);
  }

  return (
    <View style={styles.form}>
      <Text style={styles.heading}>Бүртгүүлэх</Text>
      <TextInput style={styles.input} placeholder="Нэр" value={displayName} onChangeText={setDisplayName} />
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
        placeholder="Нууц үг (8+ тэмдэгт)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={[styles.button, loading && styles.disabled]} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Бүртгүүлэх</Text>}
      </Pressable>
      <Pressable onPress={onGoLogin}>
        <Text style={styles.link}>Бүртгэлтэй юу? Нэвтрэх</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', gap: 12 },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: '#dc2626', fontSize: 15 },
  button: { backgroundColor: '#16a34a', borderRadius: 8, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: '#2563eb', textAlign: 'center', marginTop: 4 },
});
