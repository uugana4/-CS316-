import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';

// Дэлгэц зурах үеийн алдаа: дотоод мессежийг биш, ойлгомжтой текст ба сэргээх товч харуулна
function Fallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Уучлаарай, алдаа гарлаа</Text>
      <Text>Дахин оролдох эсвэл аппаа хаагаад дахин нээнэ үү.</Text>
      <Pressable style={styles.button} onPress={resetErrorBoundary}>
        <Text style={styles.buttonText}>Дахин оролдох</Text>
      </Pressable>
    </View>
  );
}

export function AppErrorBoundary({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  return (
    <ErrorBoundary
      FallbackComponent={Fallback}
      onReset={onReset}
      onError={(error) => console.error('Дэлгэцийн алдаа:', error)} // хөгжүүлэгчид: бүрэн алдаа консолд
    >
      {children}
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#fee2e2', borderRadius: 12, padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '700', color: '#b91c1c' },
  button: { backgroundColor: '#dc2626', borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
