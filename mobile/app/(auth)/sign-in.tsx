import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    if (!email || !password) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Sign in failed', error.message);
    }
    // On success, the auth listener in authStore triggers the redirect automatically
  }

  return (
    <View className="flex-1 bg-brand-light px-8 justify-center">
      <TouchableOpacity className="mb-8" onPress={() => router.back()}>
        <Text className="text-brand-orange">← Back</Text>
      </TouchableOpacity>

      <Text className="text-2xl font-bold text-brand-dark mb-8">Welcome back</Text>

      <TextInput
        className="border border-gray-200 rounded-xl px-4 py-3 mb-4 text-brand-dark bg-white"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        className="border border-gray-200 rounded-xl px-4 py-3 mb-6 text-brand-dark bg-white"
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity
        className="bg-brand-orange rounded-2xl py-4 items-center"
        onPress={handleSignIn}
        disabled={loading}
      >
        <Text className="text-white font-semibold text-base">
          {loading ? 'Signing in...' : 'Sign In'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity className="mt-6 items-center" onPress={() => router.push('/(auth)/sign-up')}>
        <Text className="text-brand-grey">
          No account? <Text className="text-brand-orange">Sign up</Text>
        </Text>
      </TouchableOpacity>
    </View>
  );
}
