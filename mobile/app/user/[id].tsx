import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';

import { apiRequest } from '@/lib/api';

interface UserProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  posts_count: number;
  claims_count: number;
}

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ['user', id],
    queryFn: () => apiRequest<UserProfile>(`/users/${id}`),
  });

  if (isLoading || !profile) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-brand-grey">Loading...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-brand-light">
      <TouchableOpacity className="pt-14 px-4 pb-4" onPress={() => router.back()}>
        <Text className="text-brand-orange">← Back</Text>
      </TouchableOpacity>

      <View className="px-4">
        <View className="bg-white rounded-2xl p-5">
          <View className="flex-row items-center mb-4">
            <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mr-4">
              <Text className="text-3xl">🦝</Text>
            </View>
            <View>
              <Text className="text-brand-dark font-bold text-lg">
                {profile.display_name ?? profile.username}
              </Text>
              <Text className="text-brand-grey">@{profile.username}</Text>
            </View>
          </View>

          {profile.bio && (
            <Text className="text-brand-dark mb-4">{profile.bio}</Text>
          )}

          <View className="flex-row justify-around">
            <View className="items-center">
              <Text className="text-brand-dark font-bold text-xl">{profile.posts_count}</Text>
              <Text className="text-brand-grey text-xs">Posts</Text>
            </View>
            <View className="items-center">
              <Text className="text-brand-dark font-bold text-xl">{profile.claims_count}</Text>
              <Text className="text-brand-grey text-xs">Claims</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
