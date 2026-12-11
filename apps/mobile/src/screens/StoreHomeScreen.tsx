import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { User } from '../api/auth';
import { createOffer, getStoreOffers, StoreOffer } from '../api/offers';
import { formatUbDate } from '../history';
import { OfferForm, offerStatus, toOfferPayload } from '../offers';

interface Props {
  user: User;
  apiUrl: string;
  token: string;
  onLogout: () => void;
  onUnauthorized: () => void;
}

const EMPTY: OfferForm = { title: '', description: '', creditCost: '', quantity: '', days: '30' };

// Дэлгүүрийн нүүр (US-10): урамшуулал нийтлэх, өөрийн урамшууллыг харах
export function StoreHomeScreen({ user, apiUrl, token, onLogout, onUnauthorized }: Props) {
  const [offers, setOffers] = useState<StoreOffer[] | null>(null);
  const [form, setForm] = useState<OfferForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const [reload, setReload] = useState(0); // нийтэлсний дараа жагсаалтыг дахин татах

  useEffect(() => {
    let alive = true; // дэлгэц хаагдсаны дараа ирсэн хариугаар state өөрчлөхгүй
    getStoreOffers(apiUrl, token).then((r) => {
      if (!alive) return;
      if (r.ok) setOffers(r.data);
      else if (r.unauthorized) onUnauthorized();
      else setMessage({ text: r.message, ok: false });
    });
    return () => {
      alive = false;
    };
  }, [apiUrl, token, onUnauthorized, reload]);

  async function submit() {
    setBusy(true);
    setMessage(null);
    const r = await createOffer(apiUrl, token, toOfferPayload(form, new Date()));
    setBusy(false);
    if (!r.ok) {
      if (r.unauthorized) return onUnauthorized();
      return setMessage({ text: r.message, ok: false });
    }
    setMessage({ text: `«${r.data.title}» нийтлэгдлээ`, ok: true });
    setForm(EMPTY);
    setReload((n) => n + 1);
  }

  const field = (key: keyof OfferForm, label: string, numeric = false) => (
    <TextInput
      style={styles.input}
      placeholder={label}
      value={form[key]}
      keyboardType={numeric ? 'number-pad' : 'default'}
      onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))}
    />
  );

  const now = new Date();
  return (
    <View style={styles.box}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{user.displayName} — дэлгүүр</Text>
        <Text style={styles.section}>Шинэ урамшуулал</Text>
        {field('title', 'Гарчиг (жишээ: Номын 15% хөнгөлөлт)')}
        {field('description', 'Хөнгөлөлтийн тайлбар')}
        {field('creditCost', 'Кредитийн үнэ', true)}
        {field('quantity', 'Тоо хязгаар', true)}
        {field('days', 'Хэдэн хоног хүчинтэй', true)}
        {busy ? (
          <ActivityIndicator />
        ) : (
          <Pressable style={styles.primary} onPress={submit}>
            <Text style={styles.primaryText}>Нийтлэх</Text>
          </Pressable>
        )}
        {message && <Text style={message.ok ? styles.ok : styles.error}>{message.text}</Text>}
        <Text style={styles.section}>Миний урамшуулал</Text>
        {!offers ? (
          <ActivityIndicator />
        ) : offers.length === 0 ? (
          <Text>Одоогоор урамшуулал алга</Text>
        ) : (
          offers.map((o) => (
            <View key={o.id} style={styles.row}>
              <Text style={styles.label}>{o.title}</Text>
              <Text style={styles.meta}>
                {o.creditCost} кредит · {o.quantityLeft} үлдсэн · {formatUbDate(o.validUntil)} хүртэл
              </Text>
              <Text style={offerStatus(o, now) === 'Идэвхтэй' ? styles.ok : styles.meta}>{offerStatus(o, now)}</Text>
            </View>
          ))
        )}
      </ScrollView>
      <Pressable style={styles.secondary} onPress={onLogout}>
        <Text>Гарах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#e0f2fe', borderRadius: 12, padding: 20, gap: 10 },
  scroll: { maxHeight: 560 },
  content: { gap: 8 },
  title: { fontSize: 20, fontWeight: '700' },
  section: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  primary: { backgroundColor: '#0284c7', borderRadius: 8, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  row: { backgroundColor: '#fff', borderRadius: 10, padding: 12, gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  meta: { color: '#666' },
  ok: { color: '#15803d', fontWeight: '600' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
