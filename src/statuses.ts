import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StorageAccessFramework as SAF, getInfoAsync } from 'expo-file-system/legacy';

export type SourceId = 'whatsapp' | 'business';
export type MediaKind = 'image' | 'video' | 'audio';

export type StatusItem = {
  uri: string; // SAF content:// URI
  name: string;
  kind: MediaKind;
  source: SourceId;
  modified: number; // seconds since epoch
  /** Song stored by WhatsApp as a separate file for a picture status; plays and saves with the picture. */
  audio?: { uri: string; name: string };
};

export const SOURCES: Record<SourceId, { label: string; short: string; folder: string; legacyFolder: string }> = {
  whatsapp: {
    label: 'WhatsApp',
    short: 'WA',
    folder: 'Android/media/com.whatsapp/WhatsApp/Media/.Statuses',
    legacyFolder: 'WhatsApp/Media/.Statuses',
  },
  business: {
    label: 'WhatsApp Business',
    short: 'WB',
    folder: 'Android/media/com.whatsapp.w4b/WhatsApp Business/Media/.Statuses',
    legacyFolder: 'WhatsApp Business/Media/.Statuses',
  },
};

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'];
// Image statuses posted with a song are stored by WhatsApp as video files (mp4).
const VIDEO_EXT = ['mp4', '3gp', 'mkv', 'webm', 'mov'];
// Voice / audio-only statuses.
const AUDIO_EXT = ['opus', 'ogg', 'm4a', 'aac', 'mp3', 'amr', 'wav'];

const storageKey = (s: SourceId) => `statusFolderUri:${s}`;

function folderFor(source: SourceId) {
  const isAndroid11Plus = Platform.OS === 'android' && Number(Platform.Version) >= 30;
  return isAndroid11Plus ? SOURCES[source].folder : SOURCES[source].legacyFolder;
}

/** SAF document URI used to open the system folder picker directly inside .Statuses */
function initialUriFor(source: SourceId) {
  const docId = encodeURIComponent(`primary:${folderFor(source)}`);
  return `content://com.android.externalstorage.documents/document/${docId}`;
}

export function kindOf(name: string): MediaKind | null {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  if (AUDIO_EXT.includes(ext)) return 'audio';
  return null;
}

/** Last path segment of a SAF URI, decoded: ".../document/primary%3A...%2F.Statuses%2Fabc.jpg" -> "abc.jpg" */
export function fileNameOf(uri: string) {
  const last = decodeURIComponent(uri.split('/').pop() ?? '');
  return last.split('/').pop() ?? last;
}

export async function getSavedFolder(source: SourceId) {
  return AsyncStorage.getItem(storageKey(source));
}

export async function forgetFolder(source: SourceId) {
  await AsyncStorage.removeItem(storageKey(source));
}

export type GrantResult = { ok: true } | { ok: false; reason: 'cancelled' | 'wrong-folder' };

/** Opens the Android folder picker at the .Statuses folder and remembers the granted URI. */
export async function grantFolder(source: SourceId): Promise<GrantResult> {
  const res = await SAF.requestDirectoryPermissionsAsync(initialUriFor(source));
  if (!res.granted) return { ok: false, reason: 'cancelled' };
  if (!decodeURIComponent(res.directoryUri).endsWith('.Statuses')) {
    return { ok: false, reason: 'wrong-folder' };
  }
  await AsyncStorage.setItem(storageKey(source), res.directoryUri);
  return { ok: true };
}

async function listSource(source: SourceId): Promise<StatusItem[]> {
  const dir = await getSavedFolder(source);
  if (!dir) return [];
  let uris: string[];
  try {
    uris = await SAF.readDirectoryAsync(dir);
  } catch {
    // Permission revoked or WhatsApp uninstalled: ask again next time.
    await forgetFolder(source);
    return [];
  }
  const items = await Promise.all(
    uris.map(async (uri): Promise<StatusItem | null> => {
      const name = fileNameOf(uri);
      const kind = kindOf(name);
      if (!kind) return null; // skips .nomedia and unknown files
      let modified = 0;
      try {
        const info = await getInfoAsync(uri);
        if (info.exists) modified = info.modificationTime ?? 0;
      } catch {}
      return { uri, name, kind, source, modified };
    }),
  );
  return pairSongs(items.filter((i): i is StatusItem => i !== null));
}

const baseName = (name: string) => name.replace(/\.[^.]+$/, '');
/** A picture and its song are written by WhatsApp at about the same moment (`modified` is in seconds). */
const PAIR_WINDOW_S = 5;

/**
 * Some picture statuses with music are stored as two files: the picture and the song.
 * Attach each song to its picture (same file name, otherwise the picture saved closest in time)
 * so they show, play and save as one status. Songs with no matching picture stay as audio statuses.
 */
function pairSongs(items: StatusItem[]): StatusItem[] {
  const images = items.filter((i) => i.kind === 'image');
  const claimed = new Set<StatusItem>();
  const paired = new Set<StatusItem>();

  for (const song of items.filter((i) => i.kind === 'audio')) {
    let match = images.find((img) => !claimed.has(img) && baseName(img.name) === baseName(song.name));
    if (!match && song.modified > 0) {
      let best = PAIR_WINDOW_S + 1;
      for (const img of images) {
        if (claimed.has(img) || img.modified <= 0) continue;
        const diff = Math.abs(img.modified - song.modified);
        if (diff < best) {
          best = diff;
          match = img;
        }
      }
    }
    if (match) {
      claimed.add(match);
      paired.add(song);
      match.audio = { uri: song.uri, name: song.name };
    }
  }
  return items.filter((i) => !paired.has(i));
}

/** All statuses from every granted source (WhatsApp + Business), newest first. */
export async function listStatuses(): Promise<StatusItem[]> {
  const all = (await Promise.all((Object.keys(SOURCES) as SourceId[]).map(listSource))).flat();
  return all.sort((a, b) => b.modified - a.modified);
}
