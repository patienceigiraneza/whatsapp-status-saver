import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SOURCES, type SourceId } from '../statuses';
import { colors } from '../theme';

type Props = {
  connected: Record<SourceId, boolean>;
  onConnect: (s: SourceId) => void;
  onDisconnect: (s: SourceId) => void;
  onDone?: () => void;
};

export function GrantAccess({ connected, onConnect, onDisconnect, onDone }: Props) {
  const anyConnected = connected.whatsapp || connected.business;
  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={styles.title}>Connect your WhatsApp status folders</Text>
      <Text style={styles.body}>
        1. Open WhatsApp (or WhatsApp Business) and view the statuses you want.{'\n'}
        2. Tap <Text style={styles.b}>Connect</Text> below. Android opens the hidden <Text style={styles.b}>.Statuses</Text> folder.{'\n'}
        3. Tap <Text style={styles.b}>Use this folder</Text>, then <Text style={styles.b}>Allow</Text>.{'\n\n'}
        You only do this once per app. You can connect both.
      </Text>

      {(Object.keys(SOURCES) as SourceId[]).map((s) => (
        <View key={s} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{SOURCES[s].label}</Text>
            <Text style={[styles.state, connected[s] && { color: colors.primary }]}>
              {connected[s] ? '● Connected' : '○ Not connected'}
            </Text>
          </View>
          <Pressable
            style={[styles.btn, connected[s] && styles.btnGhost]}
            onPress={() => (connected[s] ? onDisconnect(s) : onConnect(s))}
          >
            <Text style={[styles.btnText, connected[s] && { color: colors.primary }]}>
              {connected[s] ? 'Disconnect' : 'Connect'}
            </Text>
          </Pressable>
        </View>
      ))}

      {onDone && anyConnected && (
        <Pressable style={[styles.btn, styles.done]} onPress={onDone}>
          <Text style={styles.btnText}>Show statuses</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, gap: 14 },
  title: { fontSize: 20, fontWeight: '700', color: '#111' },
  body: { fontSize: 14, color: '#444', lineHeight: 21 },
  b: { fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 16, elevation: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  state: { fontSize: 13, color: '#888', marginTop: 2 },
  btn: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, alignItems: 'center' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  btnText: { color: '#fff', fontWeight: '700' },
  done: { marginTop: 8, paddingVertical: 14 },
});
