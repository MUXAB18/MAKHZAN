import { APP_NAME } from '@makhzan/shared';
import { StyleSheet, Text, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{APP_NAME}</Text>
      <Text style={styles.subtitle}>
        B2B agricultural export marketplace connecting Pakistani suppliers with Gulf buyers.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 36, fontWeight: '600', color: '#064e3b' },
  subtitle: { fontSize: 17, color: '#475569' },
});
