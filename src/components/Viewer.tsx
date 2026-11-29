import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { GridItem } from './MediaGrid';

type Props = {
  items: GridItem[];
  /** Index of the item to show, or null when the viewer is closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onDownload?: (item: GridItem) => void;
  onShare?: (item: GridItem) => void;
  savingKey?: string | null;
};

export function Viewer({ items, index, onIndexChange, onClose, onDownload, onShare, savingKey }: Props) {
  const visible = index !== null && index < items.length;
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {visible && (
        <Pager
          items={items}
          index={index}
          onIndexChange={onIndexChange}
          onClose={onClose}
          onDownload={onDownload}
          onShare={onShare}
          savingKey={savingKey}
        />
      )}
    </Modal>
  );
}

/** Swipe left/right to move between statuses. Only the visible page plays video/audio. */
function Pager({ items, index, onIndexChange, onClose, onDownload, onShare, savingKey }: Props & { index: number }) {
  const { width } = useWindowDimensions();
  // Index at the moment the viewer opened; the list scrolls there once.
  const [startIndex] = useState(index);
  const item = items[index];

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" hidden={false} />
      <Text style={styles.counter}>
        {index + 1} / {items.length}
      </Text>

      <FlatList
        style={styles.media}
        data={items}
        keyExtractor={(i) => i.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={startIndex}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== index && i >= 0 && i < items.length) onIndexChange(i);
        }}
        renderItem={({ item: page, index: i }) => (
          <View style={{ width, flex: 1 }}>
            {page.kind === 'image' ? (
              <>
                <Image source={{ uri: page.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
                {page.audioUri && i === index && <SongPlayer uri={page.audioUri} />}
              </>
            ) : i === index ? (
              <Player uri={page.uri} audioOnly={page.kind === 'audio'} />
            ) : page.kind === 'video' ? (
              <Image source={{ uri: page.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
            ) : (
              <AudioArt />
            )}
          </View>
        )}
      />

      <View style={styles.bar}>
        <Btn label="✕ Close" onPress={onClose} />
        {onShare && <Btn label="↗ Share" onPress={() => onShare(item)} />}
        {onDownload && (
          <Btn
            label={savingKey === item.key ? 'Saving…' : item.saved ? '✓ Saved' : '⬇ Download'}
            onPress={() => onDownload(item)}
            primary
          />
        )}
      </View>
    </SafeAreaView>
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
      {audioOnly && <AudioArt />}
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
    </View>
  );
}

/** The separately stored song of a picture status: plays over the picture with a small control bar. */
function SongPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = false;
    p.play();
  });
  return (
    <View style={styles.songBar}>
      <Text style={styles.songLabel}>♪ Song</Text>
      <VideoView player={player} style={styles.songControls} nativeControls />
    </View>
  );
}

function AudioArt() {
  return (
    <View style={styles.audioArt}>
      <Text style={styles.audioIcon}>♪</Text>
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
  counter: { color: '#fff', textAlign: 'center', paddingVertical: 8, fontWeight: '600', opacity: 0.8 },
  audioArt: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  audioIcon: { fontSize: 96, color: '#fff' },
  songBar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  songLabel: { color: '#fff', fontWeight: '700', paddingHorizontal: 12, paddingTop: 6 },
  songControls: { height: 64, width: '100%' },
  bar: { flexDirection: 'row', justifyContent: 'space-around', padding: 12, gap: 8 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 24, backgroundColor: '#333', alignItems: 'center' },
  btnPrimary: { backgroundColor: '#128C7E' },
  btnText: { color: '#fff', fontWeight: '700' },
});
