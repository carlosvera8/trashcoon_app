/**
 * FEED TAB — list view of nearby posts, newest first.
 * Pull-to-refresh via TanStack Query.
 */
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';

import { apiRequest } from '@/lib/api';
import { useLocationStore } from '@/stores/locationStore';

interface Post {
  id: string;
  title: string;
  thumbnail_url: string | null;
  status: string;
  category: { slug: string; icon: string; label: string };
  distance_meters: number | null;
  created_at: string;
  expires_at: string;
}

interface PostListResponse {
  items: Post[];
  total_nearby: number;
}

function PostCard({ post, onPress }: { post: Post; onPress: () => void }) {
  const distanceText = post.distance_meters
    ? post.distance_meters < 1000
      ? `${Math.round(post.distance_meters)}m`
      : `${(post.distance_meters / 1000).toFixed(1)}km`
    : null;

  const statusColor: Record<string, string> = {
    available: 'bg-status-available',
    claimed: 'bg-status-claimed',
    expired: 'bg-status-expired',
  };

  return (
    <TouchableOpacity
      className="bg-white mx-4 mb-3 rounded-2xl p-4 shadow-sm"
      onPress={onPress}
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-1 mr-3">
          <Text className="text-brand-dark font-semibold text-base" numberOfLines={2}>
            {post.category.icon} {post.title}
          </Text>
          <Text className="text-brand-grey text-sm mt-1">{post.category.label}</Text>
          {distanceText && (
            <Text className="text-brand-grey text-xs mt-1">📍 {distanceText} away</Text>
          )}
        </View>
        <View className={`px-2 py-1 rounded-full ${statusColor[post.status] ?? 'bg-gray-200'}`}>
          <Text className="text-white text-xs font-medium capitalize">{post.status}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function FeedScreen() {
  const router = useRouter();
  const { lat, lng, searchRadius } = useLocationStore();

  const { data, isLoading, refetch, isRefetching } = useQuery<PostListResponse>({
    queryKey: ['posts', lat, lng, searchRadius],
    queryFn: () =>
      apiRequest<PostListResponse>(
        `/posts?lat=${lat}&lng=${lng}&radius=${searchRadius}&limit=50`
      ),
    enabled: lat !== null && lng !== null,
  });

  if (!lat) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-brand-grey">Getting your location...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-brand-light">
      <View className="pt-14 pb-3 px-4">
        <Text className="text-2xl font-bold text-brand-dark">Nearby</Text>
        {data && (
          <Text className="text-brand-grey text-sm">{data.total_nearby} items within {searchRadius / 1000}km</Text>
        )}
      </View>

      <FlatList
        data={data?.items ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} />
        )}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F97316" />
        }
        ListEmptyComponent={
          !isLoading ? (
            <View className="items-center mt-20">
              <Text className="text-4xl">🦝</Text>
              <Text className="text-brand-grey mt-2">Nothing nearby yet.</Text>
              <Text className="text-brand-grey text-sm">Be the first to post something!</Text>
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      />
    </View>
  );
}
