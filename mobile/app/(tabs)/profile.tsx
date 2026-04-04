import { useQuery } from '@tanstack/react-query';
import { Text, TouchableOpacity, View } from 'react-native';

import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

interface UserProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  posts_count: number;
  claims_count: number;
}

export default function ProfileScreen() {
  const { user, signOut } = useAuthStore();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ['profile', 'me'],
    queryFn: () => apiRequest<UserProfile>('/auth/me'),
    enabled: !!user,
  });

  return (
    <View className="flex-1 bg-brand-light">
      <View className="pt-14 px-4">
        <Text className="text-2xl font-bold text-brand-dark mb-6">Profile</Text>

        {profile && (
          <View className="bg-white rounded-2xl p-5 mb-4">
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
        )}

        <TouchableOpacity
          className="bg-white rounded-2xl p-4 mb-3 flex-row items-center"
          onPress={() => {}}
        >
          <Text className="text-brand-dark flex-1">My Posts</Text>
          <Text className="text-brand-grey">→</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className="bg-white rounded-2xl p-4 mb-3 flex-row items-center"
          onPress={() => {}}
        >
          <Text className="text-brand-dark flex-1">Edit Profile</Text>
          <Text className="text-brand-grey">→</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className="bg-white rounded-2xl p-4 mb-3 flex-row items-center border border-red-100"
          onPress={signOut}
        >
          <Text className="text-red-500 flex-1">Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
