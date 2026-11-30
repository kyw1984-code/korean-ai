import { useState, useEffect, useRef, useCallback } from 'react';

type SpeechModule = typeof import('expo-speech-recognition');

let speech: SpeechModule | null = null;
try {
  speech = require('expo-speech-recognition') as SpeechModule;
} catch { /* native module unavailable (Expo Go) */ }

interface UseVoiceInputResult {
  isAvailable: boolean;
  isListening: boolean;
  /** Live (interim + final) transcript of the current utterance. */
  transcript: string;
  start: () => Promise<'started' | 'denied' | 'unavailable'>;
  stop: () => void;
}

/** Korean speech-to-text for the chat input (on-device when supported). */
export function useVoiceInput(onFinal?: (text: string) => void): UseVoiceInputResult {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(() => {
    if (!speech) return;
    const mod = speech.ExpoSpeechRecognitionModule;
    const subs = [
      mod.addListener('start', () => setIsListening(true)),
      mod.addListener('end', () => setIsListening(false)),
      mod.addListener('error', () => setIsListening(false)),
      mod.addListener('result', (event) => {
        const text = event.results[0]?.transcript ?? '';
        setTranscript(text);
        if (event.isFinal && text) onFinalRef.current?.(text);
      }),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      mod.abort();
    };
  }, []);

  const start = useCallback(async () => {
    if (!speech) return 'unavailable' as const;
    const mod = speech.ExpoSpeechRecognitionModule;
    if (!mod.isRecognitionAvailable()) return 'unavailable' as const;
    const perm = await mod.requestPermissionsAsync();
    if (!perm.granted) return 'denied' as const;
    setTranscript('');
    mod.start({
      lang: 'ko-KR',
      interimResults: true,
      continuous: false,
      addsPunctuation: true,
      requiresOnDeviceRecognition: false,
    });
    return 'started' as const;
  }, []);

  const stop = useCallback(() => {
    speech?.ExpoSpeechRecognitionModule.stop();
  }, []);

  return { isAvailable: speech !== null, isListening, transcript, start, stop };
}
