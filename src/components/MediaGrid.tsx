import { Dimensions, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { MediaKind } from '../statuses';
import { colors } from '../theme';

export type GridItem = {
  key: string;
  uri: string;
  name: string;
  kind: MediaKind;
  badge?: string; // e.g. "WA" / "WB"
  saved?: boolean;
  /** Song stored separately for a picture status; plays along with the picture. */
  audioUri?: string;
};

type Props = {
  items: GridItem[];
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (item: GridItem) => void;
  onDownload?: (item: GridItem) => void;
  savingKey?: string | null;
  empty: string;
};

const COLS = 3;
const GAP = 4;
const SIZE = (Dimensions.get('window').width - GAP * (COLS + 1)) / COLS;

export function MediaGrid({ items, refreshing, onRefresh, onOpen, onDownload, savingKey, empty }: Props) {
  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.key}
      numColumns={COLS}
      contentContainerStyle={{ padding: GAP / 2, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{empty}</Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable style={styles.tile} onPress={() => onOpen(item)}>
          {item.kind === 'audio' ? (
            <View style={[styles.thumb, styles.audio]}>
              <Text style={styles.audioIcon}>♪</Text>
              <Text style={styles.audioName} numberOfLines={1}>
                Voice / audio
              </Text>
            </View>
          ) : (
            <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" recyclingKey={item.key} />
          )}

          {item.audioUri && (
            <View style={styles.song}>
              <Text style={styles.songText}>♪ Song</Text>
            </View>
          )}
          {item.kind === 'video' && (
            <View style={styles.play}>
              <Text style={styles.playText}>▶</Text>
            </View>
          )}
          {item.badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.badge}</Text>
            </View>
          )}

          {onDownload && (
            <Pressable
              style={[styles.download, item.saved && styles.downloaded]}
              onPress={() => onDownload(item)}
              disabled={savingKey === item.key}
              hitSlop={6}
            >
              <Text style={styles.downloadText}>
                {savingKey === item.key ? '…' : item.saved ? '✓ Saved' : '⬇ Save'}
              </Text>
            </Pressable>
          )}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  tile: { width: SIZE, height: SIZE * 1.4, margin: GAP / 2, borderRadius: 8, overflow: 'hidden', backgroundColor: '#ddd' },
  thumb: { width: '100%', height: '100%' },
  audio: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  audioIcon: { fontSize: 40, color: '#fff' },
  audioName: { color: '#fff', fontSize: 12, marginTop: 4 },
  play: {
    position: 'absolute', top: '40%', alignSelf: 'center', width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  playText: { color: '#fff', fontSize: 16, marginLeft: 2 },
  badge: { position: 'absolute', top: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  song: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  songText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  download: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.primary, paddingVertical: 6, alignItems: 'center' },
  downloaded: { backgroundColor: '#555' },
  downloadText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { color: '#666', textAlign: 'center', lineHeight: 20 },
});
