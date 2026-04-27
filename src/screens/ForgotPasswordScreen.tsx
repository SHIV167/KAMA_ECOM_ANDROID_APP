import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';

export default function ForgotPasswordScreen() {
  const navigation = useNavigation<any>();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const onSubmit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      Toast.show({ type: 'error', text1: 'Email required', text2: 'Please enter your email.', position: 'bottom', bottomOffset: 100 });
      return;
    }
    if (!isValidEmail(trimmed)) {
      Toast.show({ type: 'error', text1: 'Invalid email', text2: 'Please enter a valid email.', position: 'bottom', bottomOffset: 100 });
      return;
    }

    setLoading(true);
    try {
      await apiRequest('POST', '/api/auth/forgot-password', { email: trimmed, client: 'native' }, { auth: false });
      Toast.show({
        type: 'success',
        text1: 'Reset link sent',
        text2: 'Check your email for the reset link.',
        position: 'bottom',
        bottomOffset: 100,
        visibilityTime: 3500,
      });
      navigation.goBack();
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed',
        text2: String(e?.message || 'Unable to send reset link'),
        position: 'bottom',
        bottomOffset: 100,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-white">
      <MobileHeader title="Forgot Password" showBack onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
        >
          <View className="px-6 pt-10 pb-20">
            <Text className="text-2xl font-extrabold text-zinc-900">Reset your password</Text>
            <Text className="text-sm text-zinc-600 mt-2">
              Enter your registered email address. We'll send you a reset link.
            </Text>

            <View className="mt-8">
              <Text className="text-sm font-semibold text-zinc-800 mb-2">Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <Pressable
              onPress={onSubmit}
              disabled={loading}
              style={{
                backgroundColor: '#ad3132',
                borderRadius: 12,
                paddingVertical: 16,
                paddingHorizontal: 24,
                marginTop: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: '#fff',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 4,
                elevation: 8,
                minHeight: 56,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
                  Send Reset Link
                </Text>
              )}
            </Pressable>

            <View className="mt-12 mb-8 px-2">
              <Text className="text-sm text-zinc-600 text-center">
                Remember your password?{' '}
                <Text
                  className="text-[#ad3132] font-semibold"
                  onPress={() => navigation.navigate('Login')}
                >
                  Login
                </Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
