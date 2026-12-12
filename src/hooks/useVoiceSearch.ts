import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform, Alert, Linking, PermissionsAndroid } from 'react-native';

let Voice: any = null;

// Lazy-load the native module to avoid crashes on web or when not installed
try {
  const mod = require('@react-native-voice/voice');
  // The package may export as CommonJS (module.exports = Voice) or
  // transpiled ESM (module.exports.default = Voice). Try both.
  Voice = mod?.default ?? mod;
} catch (e) {
  // Module not available — will gracefully fall back to no-op
  console.log('[useVoiceSearch] @react-native-voice/voice not available');
}

export function useVoiceSearch() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'undetermined' | 'granted' | 'denied' | 'blocked'>('undetermined');
  const isMounted = useRef(true);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch((err) => {
      console.error('[useVoiceSearch] Failed to open settings:', err);
      Alert.alert('Error', 'Could not open settings. Please enable microphone access manually.');
    });
  }, []);

  useEffect(() => {
    isMounted.current = true;
    if (Voice) {
      setIsAvailable(true);
      console.log('[useVoiceSearch] Voice module loaded successfully');
    } else {
      setIsAvailable(false);
      console.log('[useVoiceSearch] Voice module not available — voice search disabled');
    }

    return () => {
      isMounted.current = false;
      if (Voice && typeof Voice.destroy === 'function') {
        Voice.destroy().catch(() => {});
      }
    };
  }, []);

  const requestMicrophonePermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true; // iOS handles this via the system dialog on Voice.start()
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission',
          message: 'Voice search needs access to your microphone so you can search by speaking.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
        setPermissionStatus('granted');
        return true;
      } else if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        setPermissionStatus('blocked');
        Alert.alert(
          'Microphone Permission Blocked',
          'Voice search needs microphone access. Please enable it in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: openSettings },
          ]
        );
        return false;
      } else {
        setPermissionStatus('denied');
        return false;
      }
    } catch (err) {
      console.error('[useVoiceSearch] Permission request error:', err);
      return false;
    }
  }, [openSettings]);

  const startListening = useCallback(async () => {
    if (!Voice) {
      setError('Voice search is not available on this platform.');
      console.log('[useVoiceSearch] Voice module not available');
      return;
    }

    // Ask for runtime permission on Android before starting
    const hasPermission = await requestMicrophonePermission();
    if (!hasPermission) return;

    setError(null);
    setTranscript('');

    try {
      Voice.removeAllListeners?.();

      Voice.onSpeechStart = () => {
        console.log('[useVoiceSearch] Speech started');
        if (isMounted.current) {
          setIsListening(true);
          setPermissionStatus('granted');
        }
      };

      Voice.onSpeechEnd = () => {
        console.log('[useVoiceSearch] Speech ended');
        if (isMounted.current) setIsListening(false);
      };

      Voice.onSpeechPartialResults = (e: any) => {
        if (isMounted.current && e.value && e.value.length > 0) {
          setTranscript(e.value[0]);
        }
      };

      Voice.onSpeechResults = (e: any) => {
        if (isMounted.current && e.value && e.value.length > 0) {
          const result = e.value[0];
          console.log('[useVoiceSearch] Speech results:', result);
          setTranscript(result);
        }
      };

      Voice.onSpeechError = (e: any) => {
        console.error('[useVoiceSearch] Speech error:', e);
        if (isMounted.current) {
          setIsListening(false);
          const errMsg = e.error?.message || 'Speech recognition error';

          if (
            errMsg.includes('permission') ||
            errMsg.includes('Permission') ||
            errMsg.includes('denied')
          ) {
            setPermissionStatus('denied');
            Alert.alert(
              'Microphone Permission Required',
              'Voice search needs microphone access to work. Please enable it in your device settings.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: openSettings },
              ]
            );
            return;
          }

          // Ignore "no match" / "no speech" errors — user just didn't speak
          if (
            errMsg.includes('No match') ||
            errMsg.includes('No speech') ||
            errMsg.includes('code 7') ||
            errMsg.includes('code 6')
          ) {
            setError(null);
            return;
          }
          setError(errMsg);
        }
      };

      console.log('[useVoiceSearch] Starting voice recognition');
      try {
        await Voice.start('en-IN');
      } catch {
        try {
          await Voice.start('en-US');
        } catch {
          await Voice.start();
        }
      }
    } catch (err: any) {
      console.error('[useVoiceSearch] Failed to start voice recognition:', err);
      setIsListening(false);
      const errMsg = err?.message || 'Failed to start voice recognition';

      if (
        errMsg.includes('permission') ||
        errMsg.includes('Permission') ||
        errMsg.includes('denied')
      ) {
        setPermissionStatus('denied');
        Alert.alert(
          'Microphone Permission Required',
          'Voice search needs microphone access to work. Please enable it in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: openSettings },
          ]
        );
        return;
      }

      setError(errMsg);
    }
  }, [openSettings, requestMicrophonePermission]);

  const stopListening = useCallback(async () => {
    if (!Voice) return;
    try {
      await Voice.stop();
    } catch (err) {
      // ignore
    }
    if (isMounted.current) setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isListening,
    transcript,
    error,
    isAvailable: isAvailable && !!Voice,
    permissionStatus,
    startListening,
    stopListening,
    toggleListening,
    setTranscript,
    setError,
    openSettings,
  };
}
