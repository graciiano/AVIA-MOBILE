import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { APP_NAME } from '@/shared/app';

/** Tela inicial provisória, até o login do card [MOB] Login. */
export function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {APP_NAME}
        </Text>
        <Text style={styles.subtitle}>Delivery da sua cidade. Em construção.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 40, fontWeight: '700' },
  subtitle: { fontSize: 16, textAlign: 'center' },
});
