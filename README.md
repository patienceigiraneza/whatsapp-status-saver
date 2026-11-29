# Status Saver

An Android app (React Native + Expo) that shows the WhatsApp and WhatsApp Business statuses you have already viewed (images, videos, image statuses with a song, and voice/audio statuses) and lets you save them to your gallery in a **Status Saver** album.

## Install on your Android phone (no Android Studio needed)

The APK is built in Expo's cloud with EAS. You need a free account at https://expo.dev.

```bash
cd ~/Documents/programming/status-saver
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

- The first time, answer **Yes** when it asks to create a project and to generate an Android keystore.
- The build takes about 10–20 minutes. When it finishes, the terminal shows a **link and a QR code**.
- On your phone, scan the QR code (or open the link), download the `.apk` and tap it.
- Android will ask you to allow **Install unknown apps** for your browser/Files app. Allow it, then tap **Install**.

## First use

1. Open WhatsApp and view some statuses.
2. Open Status Saver → **Connect** next to WhatsApp (and/or WhatsApp Business).
3. Android opens the hidden `.Statuses` folder → tap **Use this folder** → **Allow**.
4. Browse **Images / Videos / Audio**, tap **Save**. Saved files appear in your Gallery under **Status Saver** and in the **Saved** tab.

Notes:
- Only statuses you have opened in WhatsApp are available, and WhatsApp deletes them after about 24 hours, so save them before then.
- If the picker does not open in `.Statuses`, navigate to `Android/media/com.whatsapp/WhatsApp/Media/.Statuses` (Business: `Android/media/com.whatsapp.w4b/WhatsApp Business/Media/.Statuses`).

## Development

```bash
npx eas-cli@latest build -p android --profile development   # install this dev APK once
npx expo start                                               # then live-reload from your computer
npx tsc --noEmit && npx expo lint                            # checks
```

Code: `App.tsx` (screens/tabs), `src/statuses.ts` (finding statuses via Android's folder access), `src/save.ts` (save/share), `src/components/`.
