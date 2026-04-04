import { QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/stores/authStore';

/**
 * Root layout — wraps the entire app with providers and handles the auth gate.
 *
 * Auth gate logic:
 *   - Unauthenticated users → redirected to /(auth)/welcome
 *   - Authenticated users trying to visit /(auth)/* → redirected to /(tabs)/
 *
 * This is the React Native equivalent of a Next.js middleware.
 */
function AuthGate() {
  const { session, isLoading, initialize } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    initialize();
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/welcome');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)/');
    }
  }, [session, isLoading, segments]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate />
    </QueryClientProvider>
  );
}
