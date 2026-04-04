import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { apiRequest } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export default function SignUpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    if (!email || !password || !username) {
      Alert.alert('Please fill in all fields');
      return;
    }
    if (username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
      Alert.alert('Invalid username', 'Use only lowercase letters, numbers, and underscores (min 3 chars)');
      return;
    }

    setLoading(true);
    try {
      // 1. Create Supabase Auth user
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        // Email confirmation required — Supabase project setting
        Alert.alert('Check your email', 'We sent you a confirmation link.');
        router.push('/(auth)/sign-in');
        return;
      }

      // 2. Create profile row in our users table via FastAPI
      await apiRequest('/auth/register-profile', {
        method: 'POST',
        body: JSON.stringify({ username, display_name: username }),
      });

      // Auth gate redirect happens automatically via authStore listener
    } catch (err: any) {
      Alert.alert('Sign up failed', err.message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className="flex-1 bg-brand-light px-8 justify-center">
      <TouchableOpacity className="mb-8" onPress={() => router.back()}>
        <Text className="text-brand-orange">← Back</Text>
      </TouchableOpacity>

      <Text className="text-2xl font-bold text-brand-dark mb-8">Create account</Text>

      <TextInput
        className="border border-gray-200 rounded-xl px-4 py-3 mb-4 text-brand-dark bg-white"
        placeholder="Username (e.g. raccoon_hunter)"
        autoCapitalize="none"
        value={username}
        onChangeText={(t) => setUsername(t.toLowerCase())}
      />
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
        placeholder="Password (min 8 characters)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity
        className="bg-brand-orange rounded-2xl py-4 items-center"
        onPress={handleSignUp}
        disabled={loading}
      >
        <Text className="text-white font-semibold text-base">
          {loading ? 'Creating account...' : 'Create Account'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity className="mt-6 items-center" onPress={() => router.push('/(auth)/sign-in')}>
        <Text className="text-brand-grey">
          Have an account? <Text className="text-brand-orange">Sign in</Text>
        </Text>
      </TouchableOpacity>
    </View>
  );
}
