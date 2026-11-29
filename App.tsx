import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Asset } from 'expo-media-library/legacy';
import {
  SOURCES,
  forgetFolder,
  getSavedFolder,
  grantFolder,
  listStatuses,
  type MediaKind,
  type SourceId,
  type StatusItem,
} from './src/statuses';
import { getSavedNames, listSaved, saveStatus, savedKey, shareStatus } from './src/save';
import { MediaGrid, type GridItem } from './src/components/MediaGrid';
import { Viewer } from './src/components/Viewer';
import { GrantAccess } from './src/components/GrantAccess';
import { colors } from './src/theme';

type Tab = 'image' | 'video' | 'audio' | 'saved';
type Filter = 'all' | SourceId;

const TABS: { id: Tab; label: string }[] = [
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Videos' },
  { id: 'audio', label: 'Audio' },
  { id: 'saved', label: 'Saved' },
];

const toast = (msg: string) => ToastAndroid.show(msg, ToastAndroid.SHORT);

function assetKind(a: Asset): MediaKind {
  return a.mediaType === 'video' ? 'video' : a.mediaType === 'audio' ? 'audio' : 'image';
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const [connected, setConnected] = useState<Record<SourceId, boolean> | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [statuses, setStatuses] = useState<StatusItem[]>([]);
  const [saved, setSaved] = useState<Asset[]>([]);
  const [savedNames, setSavedNames] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('image');
  const [filter, setFilter] = useState<Filter>('all');
  // Key of the status open in the full-screen viewer (keeps the right item if the list refreshes).
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const loadConnected = useCallback(async () => {
    const [wa, wb] = await Promise.all([getSavedFolder('whatsapp'), getSavedFolder('business')]);
    const c = { whatsapp: !!wa, business: !!wb };
    setConnected(c);
    return c;
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [items, names, savedAssets] = await Promise.all([listStatuses(), getSavedNames(), listSaved()]);
      setStatuses(items);
      setSavedNames(names);
      setSaved(savedAssets);
      await loadConnected(); // a folder may have been forgotten if access was revoked
    } catch (e) {
      toast(`Could not load statuses: ${(e as Error).message}`);
    } finally {
      setRefreshing(false);
    }
  }, [loadConnected]);

  useEffect(() => {
    loadConnected().then((c) => {
      if (!c.whatsapp && !c.business) setShowSetup(true);
      else refresh();
    });
    // Reload when the user comes back from WhatsApp after viewing new statuses.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [loadConnected, refresh]);

  const connect = async (s: SourceId) => {
    try {
      const res = await grantFolder(s);
      if (res.ok) {
        toast(`${SOURCES[s].label} connected`);
        await refresh();
      } else if (res.reason === 'wrong-folder') {
        Alert.alert(
          'Wrong folder',
          `Please select the ".Statuses" folder:\n\n${SOURCES[s].folder}\n\nMake sure ${SOURCES[s].label} is installed and you have viewed at least one status.`,
        );
      }
    } catch (e) {
      Alert.alert('Could not open folder', (e as Error).message);
    }
  };

  const disconnect = async (s: SourceId) => {
    await forgetFolder(s);
    await loadConnected();
    await refresh();
  };

  const byKey = useMemo(() => new Map(statuses.map((s) => [`${s.source}:${s.uri}`, s])), [statuses]);

  const statusGrid: GridItem[] = useMemo(
    () =>
      statuses
        .filter((s) => tab !== 'saved' && s.kind === tab && (filter === 'all' || s.source === filter))
        .map((s) => ({
          key: `${s.source}:${s.uri}`,
          uri: s.uri,
          name: s.name,
          kind: s.kind,
          badge: SOURCES[s.source].short,
          saved: savedNames.has(savedKey(s)),
          audioUri: s.audio?.uri,
        })),
    [statuses, tab, filter, savedNames],
  );

  const savedGrid: GridItem[] = useMemo(
    () => saved.map((a) => ({ key: a.id, uri: a.uri, name: a.filename, kind: assetKind(a) })),
    [saved],
  );

  const gridItems = tab === 'saved' ? savedGrid : statusGrid;
  const openIndex = openKey ? gridItems.findIndex((g) => g.key === openKey) : -1;

  const download = async (g: GridItem) => {
    const item = byKey.get(g.key);
    if (!item) return;
    setSavingKey(g.key);
    try {
      await saveStatus(item);
      toast('Saved to gallery › Status Saver');
      setSavedNames(await getSavedNames());
      setSaved(await listSaved());
    } catch (e) {
      Alert.alert('Save failed', (e as Error).message);
    } finally {
      setSavingKey(null);
    }
  };

  const share = async (g: GridItem) => {
    const item = byKey.get(g.key);
    try {
      if (item) await shareStatus(item);
    } catch (e) {
      Alert.alert('Share failed', (e as Error).message);
    }
  };

  if (!connected)
    return (
      <View style={[styles.root, { backgroundColor: colors.primaryDark }]}>
        <StatusBar style="light" hidden={false} />
      </View>
    );

  const emptyText =
    tab === 'saved'
      ? 'Nothing saved yet.\nTap "Save" on a status to keep it.'
      : `No ${TABS.find((t) => t.id === tab)!.label.toLowerCase()} found.\n\nOpen WhatsApp, view some statuses, then pull down to refresh.`;

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      {/* White clock/battery icons on the dark green header, which extends under the phone's status bar */}
      <StatusBar style="light" hidden={false} />
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Text style={styles.title}>Status Saver</Text>
        <Pressable onPress={() => setShowSetup((v) => !v)} hitSlop={8}>
          <Text style={styles.headerBtn}>{showSetup ? 'Done' : 'Folders'}</Text>
        </Pressable>
      </View>

      {showSetup ? (
        <GrantAccess
          connected={connected}
          onConnect={connect}
          onDisconnect={disconnect}
          onDone={() => setShowSetup(false)}
        />
      ) : (
        <>
          <View style={styles.tabs}>
            {TABS.map((t) => {
              const count =
                t.id === 'saved'
                  ? saved.length
                  : statuses.filter((s) => s.kind === t.id && (filter === 'all' || s.source === filter)).length;
              return (
                <Pressable key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
                  <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                    {t.label} {count > 0 ? `(${count})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab !== 'saved' && connected.whatsapp && connected.business && (
            <View style={styles.chips}>
              {(['all', 'whatsapp', 'business'] as Filter[]).map((f) => (
                <Pressable key={f} style={[styles.chip, filter === f && styles.chipActive]} onPress={() => setFilter(f)}>
                  <Text style={[styles.chipText, filter === f && { color: '#fff' }]}>
                    {f === 'all' ? 'All' : SOURCES[f].label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <MediaGrid
            items={gridItems}
            refreshing={refreshing}
            onRefresh={refresh}
            onOpen={(g) => setOpenKey(g.key)}
            onDownload={tab === 'saved' ? undefined : download}
            savingKey={savingKey}
            empty={emptyText}
          />
        </>
      )}

      <Viewer
        items={gridItems}
        index={openIndex >= 0 ? openIndex : null}
        onIndexChange={(i) => setOpenKey(gridItems[i].key)}
        onClose={() => setOpenKey(null)}
        onDownload={tab !== 'saved' ? download : undefined}
        onShare={tab !== 'saved' ? share : undefined}
        savingKey={savingKey}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primaryDark, paddingHorizontal: 16, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  headerBtn: { color: '#fff', fontWeight: '600', fontSize: 15 },
  tabs: { flexDirection: 'row', backgroundColor: colors.primaryDark },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#fff' },
  tabText: { color: 'rgba(255,255,255,0.7)', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.primary },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
});
