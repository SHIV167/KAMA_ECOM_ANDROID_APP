import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import MobileHeader from '../components/MobileHeader';

export default function NotFoundScreen() {
  const navigation = useNavigation<any>();

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-gray-50">
      <MobileHeader title="Page Not Found" showBack onBack={() => navigation.navigate('Main')} />
      <View className="flex-1 items-center justify-center px-4">
        <View className="bg-white rounded-2xl border border-gray-200 p-6 w-full max-w-md">
          <View className="flex-row items-center mb-4">
            <Ionicons name="alert-circle" size={32} color="#ef4444" style={{ marginRight: 8 }} />
            <Text className="text-2xl font-bold text-gray-900">404 Page Not Found</Text>
          </View>

          <Text className="text-sm text-gray-600 mb-6">
            Did you forget to add the page to the router?
          </Text>

          <Pressable
            onPress={() => navigation.navigate('Main')}
            className="bg-black rounded-xl py-4 items-center"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text className="text-white font-semibold">Go to Home</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
