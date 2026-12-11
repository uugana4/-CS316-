import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getCredits } from '../api/credits';
import { getOffers, getRedemptions, Offer, redeemOffer, RedeemResult, Redemption } from '../api/offers';
import { formatUbDate } from '../history';
import { countdown, redeemBlock, redemptionLabel } from '../offers';

interface Props {
  apiUrl: string;
  token: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Урамшуулал (US-10) ба авах (US-11): үлдэгдэл, «Авах», код + тоолуур, миний урамшуулал
export function OffersScreen({ apiUrl, token, onBack, onUnauthorized }: Props) {
  const [items, setItems] = useState<Offer[] | null>(null);
  const [mine, setMine] = useState<Redemption[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [last, setLast] = useState<RedeemResult | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([getOffers(apiUrl, token), getCredits(apiUrl, token), getRedemptions(apiUrl, token)]).then(
      ([o, c, r]) => {
        if (!alive) return;
        if ((!o.ok && o.unauthorized) || (!c.ok && c.unauthorized) || (!r.ok && r.unauthorized)) {
          onUnauthorized();
          return;
        }
        if (o.ok) setItems(o.data);
        else setError(o.message);
        setBalance(c.ok ? c.data.balance : null);
        if (r.ok) setMine(r.data);
      },
    );
    return () => {
      alive = false;
    };
  }, [apiUrl, token, onUnauthorized, reload]);

  // Тоолуур: секунд тутам
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  async function handleRedeem(o: Offer) {
    setBusy(o.id);
    setNotice(null);
    const r = await redeemOffer(apiUrl, token, o.id);
    setBusy(null);
    if (r.ok) setLast(r.data);
    else if (r.unauthorized) return onUnauthorized();
    else setNotice(r.message);
    setReload((n) => n + 1); // үлдэгдэл, тоо, жагсаалтыг шинэчилнэ
  }

  const left = last ? countdown(last.expiresAt, now) : null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Урамшуулал</Text>
      <Text style={styles.meta}>Үлдэгдэл: {balance ?? '…'} кредит</Text>

      {last && (
        <View style={styles.codeBox}>
          <Text style={styles.label}>{last.offerTitle}</Text>
          <Text style={styles.code}>{last.code}</Text>
          <Text>{left ? `${left} дотор дэлгүүрт үзүүлнэ үү` : 'Хугацаа дууссан — кредит буцна'}</Text>
        </View>
      )}
      {notice && <Text style={styles.error}>{notice}</Text>}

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
          renderItem={({ item }) => {
            const block = redeemBlock(item, balance);
            const disabled = block !== null || busy !== null;
            return (
              <View style={styles.row}>
                <Text style={styles.label}>{item.title}</Text>
                <Text>
                  {item.storeName} · {item.description}
                </Text>
                <Text style={styles.meta}>
                  {item.creditCost} кредит · {item.quantityLeft} үлдсэн · {formatUbDate(item.validUntil)} хүртэл
                </Text>
                <Pressable
                  style={[styles.button, disabled && styles.disabled]}
                  disabled={disabled}
                  onPress={() => handleRedeem(item)}
                >
                  <Text style={styles.buttonText}>
                    {busy === item.id ? 'Авч байна…' : (block ?? `Авах (${item.creditCost} кредит)`)}
                  </Text>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {mine.length > 0 && (
        <>
          <Text style={styles.subtitle}>Миний урамшуулал</Text>
          <FlatList
            style={styles.mine}
            data={mine}
            keyExtractor={(r) => String(r.id)}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <Text style={styles.label}>
                  {item.offerTitle} · {item.storeName}
                </Text>
                <Text style={styles.meta}>
                  {redemptionLabel(item.status)}
                  {item.code ? ` · код ${item.code}` : ''}
                </Text>
              </View>
            )}
          />
        </>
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
  subtitle: { fontSize: 16, fontWeight: '700' },
  list: { maxHeight: 300, backgroundColor: '#fff', borderRadius: 10 },
  mine: { maxHeight: 160, backgroundColor: '#fff', borderRadius: 10 },
  row: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#eee', gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  meta: { color: '#666' },
  error: { color: '#dc2626' },
  codeBox: { backgroundColor: '#fff', borderRadius: 10, padding: 14, alignItems: 'center', gap: 4 },
  code: { fontSize: 36, fontWeight: '800', letterSpacing: 6 },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#16a34a',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 6,
  },
  disabled: { backgroundColor: '#9ca3af' },
  buttonText: { color: '#fff', fontWeight: '600' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
