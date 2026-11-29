import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { GridItem } from './MediaGrid';

type Props = {
  item: GridItem | null;
  onClose: () => void;
  onDownload?: (item: GridItem) => void;
  onShare?: (item: GridItem) => void;
  saving?: boolean;
};

export function Viewer({ item, onClose, onDownload, onShare, saving }: Props) {
  return (
    <Modal visible={!!item} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {item && (
        <SafeAreaView style={styles.root}>
          <StatusBar style="light" hidden={false} />
          <View style={styles.media}>
            {item.kind === 'image' ? (
              <Image source={{ uri: item.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
            ) : (
              <Player uri={item.uri} audioOnly={item.kind === 'audio'} />
            )}
          </View>
          <View style={styles.bar}>
            <Btn label="✕ Close" onPress={onClose} />
            {onShare && <Btn label="↗ Share" onPress={() => onShare(item)} />}
            {onDownload && (
              <Btn
                label={saving ? 'Saving…' : item.saved ? '✓ Saved' : '⬇ Download'}
                onPress={() => onDownload(item)}
                primary
              />
            )}
          </View>
        </SafeAreaView>
      )}
    </Modal>
  );
}

/** Plays videos (including image statuses with a song) and audio statuses, with sound on. */
function Player({ uri, audioOnly }: { uri: string; audioOnly: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = false;
    p.play();
  });
  return (
    <View style={StyleSheet.absoluteFill}>
      {audioOnly && (
        <View style={styles.audioArt}>
          <Text style={styles.audioIcon}>♪</Text>
        </View>
      )}
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
    </View>
  );
}

function Btn({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.btn, primary && styles.btnPrimary]}>
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  media: { flex: 1 },
  audioArt: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  audioIcon: { fontSize: 96, color: '#fff' },
  bar: { flexDirection: 'row', justifyContent: 'space-around', padding: 12, gap: 8 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 24, backgroundColor: '#333', alignItems: 'center' },
  btnPrimary: { backgroundColor: '#128C7E' },
  btnText: { color: '#fff', fontWeight: '700' },
});
