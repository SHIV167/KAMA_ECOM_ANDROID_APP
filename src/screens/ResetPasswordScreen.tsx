import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';

export default function ResetPasswordScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = String(route?.params?.token || '').trim();
    if (t) setToken(t);
  }, [route?.params?.token]);

  const onSubmit = async () => {
    const t = token.trim();
    const p = password.trim();
    const c = confirmPassword.trim();

    if (!t) {
      Toast.show({ type: 'error', text1: 'Invalid link', text2: 'Please request a new password reset link from the login screen.', position: 'bottom', bottomOffset: 100 });
      return;
    }
    if (p.length < 6) {
      Toast.show({ type: 'error', text1: 'Weak password', text2: 'Password must be at least 6 characters.', position: 'bottom', bottomOffset: 100 });
      return;
    }
    if (p !== c) {
      Toast.show({ type: 'error', text1: 'Mismatch', text2: 'Passwords do not match.', position: 'bottom', bottomOffset: 100 });
      return;
    }

    setLoading(true);
    try {
      await apiRequest('POST', '/api/auth/reset-password', { token: t, password: p }, { auth: false });
      Toast.show({
        type: 'success',
        text1: 'Password updated',
        text2: 'Please login with your new password.',
        position: 'bottom',
        bottomOffset: 100,
        visibilityTime: 3500,
      });
      navigation.navigate('Login');
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Reset failed',
        text2: String(e?.message || 'Unable to reset password'),
        position: 'bottom',
        bottomOffset: 100,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Reset Password" showBack onBack={() => navigation.goBack()} />

      <View className="flex-1 px-6 pt-10">
        <Text className="text-2xl font-extrabold text-zinc-900">Set New Password</Text>
        <Text className="text-sm text-zinc-600 mt-2">
          Enter your new password below to complete the reset process.
        </Text>

        <View className="mt-8">
          <Text className="text-sm font-semibold text-zinc-800 mb-2">New password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            autoCapitalize="none"
            className="bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3"
            placeholderTextColor="#9ca3af"
          />
        </View>

        <View className="mt-6">
          <Text className="text-sm font-semibold text-zinc-800 mb-2">Confirm password</Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="••••••••"
            secureTextEntry
            autoCapitalize="none"
            className="bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3"
            placeholderTextColor="#9ca3af"
          />
        </View>

        <Pressable
          onPress={onSubmit}
          disabled={loading}
          style={{ backgroundColor: '#ad3132' }}
          className="rounded-xl py-4 items-center mt-8"
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text className="text-white font-semibold">Update Password</Text>}
        </Pressable>

        <Pressable onPress={() => navigation.navigate('ForgotPassword')} className="items-center mt-6" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text className="text-sm text-[#ad3132] font-semibold">Need a new reset link?</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
