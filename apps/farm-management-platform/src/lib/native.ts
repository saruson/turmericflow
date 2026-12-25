import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';
import { StatusBar, Style } from '@capacitor/status-bar';

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export async function initMobilePlatform(onBack: () => void) {
  if (!Capacitor.isNativePlatform()) return () => {};
  document.documentElement.classList.add('tf-native');
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#253C2F' });
  } catch { /* ignore on unsupported */ }

  // Delay notification permission prompt slightly so MainActivity/WebView settles cleanly on Android 13+
  setTimeout(async () => {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'prompt') {
        await LocalNotifications.requestPermissions();
      }
    } catch { /* ignore */ }
  }, 1500);

  const listener = await CapApp.addListener('backButton', () => {
    onBack();
  });
  return () => {
    listener.remove().catch(() => {});
  };
}

export async function capturePhotoAsFile(source: 'camera' | 'photos' = 'camera'): Promise<File | null> {
  if (Capacitor.isNativePlatform()) {
    const photo = await Camera.getPhoto({
      quality: 75,
      width: 1400,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
    });
    if (!photo.dataUrl) return null;
    const res = await fetch(photo.dataUrl);
    const blob = await res.blob();
    return new File([blob], `capture-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
  }
  return null;
}

export async function saveTextReport(filename: string, content: string, mime = 'text/html'): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const path = `TurmericFlow/${filename}`;
    await Filesystem.writeFile({
      path,
      data: content,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return `Documents/${path}`;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export async function notifyNative(title: string, body: string, id = Math.floor(Date.now() % 1000000)) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          schedule: { at: new Date(Date.now() + 500) },
        },
      ],
    });
  } catch { /* ignore */ }
}

export async function prefSet(key: string, value: unknown) {
  const s = JSON.stringify(value);
  try { localStorage.setItem(`tf.v1.${key}`, s); } catch { /* ignore */ }
  if (Capacitor.isNativePlatform()) {
    try { await Preferences.set({ key: `tf.v1.${key}`, value: s }); } catch { /* ignore */ }
  }
}

export async function prefGet<T>(key: string, fallback: T): Promise<T> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { value } = await Preferences.get({ key: `tf.v1.${key}` });
      if (value != null) return JSON.parse(value) as T;
    } catch { /* ignore */ }
  }
  try {
    const raw = localStorage.getItem(`tf.v1.${key}`);
    if (raw != null) return JSON.parse(raw) as T;
  } catch { /* ignore */ }
  return fallback;
}

export function subscribeNetwork(onChange: (online: boolean) => void): () => void {
  let active = true;
  const check = async () => {
    try {
      const status = await Network.getStatus();
      if (active) onChange(status.connected);
    } catch {
      if (active) onChange(navigator.onLine);
    }
  };
  check();
  const handle = Network.addListener('networkStatusChange', (s) => {
    if (active) onChange(s.connected);
  });
  const onOnline = () => onChange(true);
  const onOffline = () => onChange(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  return () => {
    active = false;
    handle.then((h) => h.remove()).catch(() => {});
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}

export function startVoiceRecognition(
  lang: 'en' | 'ta' | 'hi' | 'th',
  onText: (transcript: string) => void,
  onError: (msg: string) => void,
): (() => void) | null {
  const locale = lang === 'ta' ? 'ta-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  if (Capacitor.isNativePlatform()) {
    let cancelled = false;
    import('@capacitor-community/speech-recognition')
      .then(async ({ SpeechRecognition }) => {
        const perm = await SpeechRecognition.checkPermissions();
        if (perm.speechRecognition !== 'granted') {
          const req = await SpeechRecognition.requestPermissions();
          if (req.speechRecognition !== 'granted') {
            if (!cancelled) onError('Microphone permission denied.');
            return;
          }
        }
        const res = await SpeechRecognition.start({
          language: locale,
          maxResults: 1,
          prompt: 'Speak your question...',
          partialResults: false,
          popup: true,
        });
        const transcript = res.matches?.[0];
        if (!cancelled) {
          if (transcript) onText(transcript);
          else onError('Could not hear clearly. Please try again.');
        }
      })
      .catch(() => {
        if (!cancelled) onError('Voice input failed. Please try again or type.');
      });
    return () => {
      cancelled = true;
      import('@capacitor-community/speech-recognition')
        .then(({ SpeechRecognition }) => SpeechRecognition.stop().catch(() => {}))
        .catch(() => {});
    };
  }
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) {
    onError('Voice input is not supported on this device/browser.');
    return null;
  }
  const recognition = new SR();
  recognition.lang = locale;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event: any) => {
    const transcript = event.results?.[0]?.[0]?.transcript;
    if (transcript) onText(transcript);
  };
  recognition.onerror = () => onError('Could not capture voice. Please try again or type.');
  recognition.start();
  return () => {
    try { recognition.stop(); } catch { /* ignore */ }
  };
}
