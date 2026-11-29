import AsyncStorage from '@react-native-async-storage/async-storage';
import { cacheDirectory, copyAsync, deleteAsync } from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import type { StatusItem } from './statuses';

export const ALBUM_NAME = 'Status Saver';
const SAVED_KEY = 'savedStatusNames';

export async function ensureMediaPermission() {
  const res = await MediaLibrary.requestPermissionsAsync(false, ['photo', 'video', 'audio']);
  return res.granted;
}

/** Copies a SAF content:// file to a plain file:// path in the app cache. */
async function toCacheFile(item: StatusItem) {
  const dest = `${cacheDirectory}${item.source}_${item.name}`;
  await copyAsync({ from: item.uri, to: dest });
  return dest;
}

export async function getSavedNames(): Promise<Set<string>> {
  const raw = await AsyncStorage.getItem(SAVED_KEY);
  return new Set(raw ? (JSON.parse(raw) as string[]) : []);
}

async function rememberSaved(key: string) {
  const names = await getSavedNames();
  names.add(key);
  await AsyncStorage.setItem(SAVED_KEY, JSON.stringify([...names]));
}

export const savedKey = (item: StatusItem) => `${item.source}/${item.name}`;

/** Saves a status into the gallery, in the "Status Saver" album. */
export async function saveStatus(item: StatusItem): Promise<void> {
  if (!(await ensureMediaPermission())) {
    throw new Error('Permission to save to your gallery was denied.');
  }
  const local = await toCacheFile(item);
  try {
    const asset = await MediaLibrary.createAssetAsync(local);
    try {
      const album = await MediaLibrary.getAlbumAsync(ALBUM_NAME);
      if (album) await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
      else await MediaLibrary.createAlbumAsync(ALBUM_NAME, asset, false);
    } catch {
      // Some phones refuse albums for audio files; the file is still saved (Music folder).
    }
    await rememberSaved(savedKey(item));
  } finally {
    await deleteAsync(local, { idempotent: true });
  }
}

export async function shareStatus(item: StatusItem) {
  const local = await toCacheFile(item);
  await Sharing.shareAsync(local);
}

export async function listSaved(): Promise<MediaLibrary.Asset[]> {
  const perm = await MediaLibrary.getPermissionsAsync(false, ['photo', 'video', 'audio']);
  if (!perm.granted) return [];
  const album = await MediaLibrary.getAlbumAsync(ALBUM_NAME);
  if (!album) return [];
  const page = await MediaLibrary.getAssetsAsync({
    album,
    first: 500,
    mediaType: ['photo', 'video', 'audio'],
    sortBy: [['creationTime', false]],
  });
  return page.assets;
}
