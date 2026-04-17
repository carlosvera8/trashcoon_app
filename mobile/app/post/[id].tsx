/**
 * POST DETAIL SCREEN
 * Full view of a single trash post — images, description, claim button.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Dimensions, Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

interface Post {
  id: string;
  title: string;
  description: string | null;
  image_urls: string[];
  thumbnail_url: string | null;
  status: string;
  category: { slug: string; icon: string; label: string };
  lat: number;
  lng: number;
  address_hint: string | null;
  distance_meters: number | null;
  author: { id: string; username: string; display_name: string | null };
  claimed_by: { id: string; username: string } | null;
  claimed_at: string | null;
  expires_at: string;
  view_count: number;
  created_at: string;
}

const STATUS_LABELS: Record<string, string> = {
  available: '✅ Available',
  claimed:   '📦 Claimed',
  expired:   '⏰ Expired',
  removed:   '🗑️ Removed',
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function ImageCarousel({ images, fallbackIcon }: { images: string[]; fallbackIcon: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 32));
    setActiveIndex(index);
  }

  if (images.length === 0) {
    return (
      <View className="bg-gray-100 mx-4 rounded-2xl h-56 items-center justify-center mb-4">
        <Text className="text-6xl">{fallbackIcon}</Text>
      </View>
    );
  }

  return (
    <View className="mb-4">
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        style={{ marginHorizontal: 16 }}
        contentContainerStyle={{ borderRadius: 16, overflow: 'hidden' }}
      >
        {images.map((uri, i) => (
          <Image
            key={i}
            source={{ uri }}
            style={{ width: SCREEN_WIDTH - 32, height: 224, borderRadius: 16 }}
            resizeMode="cover"
          />
        ))}
      </ScrollView>
      {images.length > 1 && (
        <View className="flex-row justify-center mt-2 gap-1">
          {images.map((_, i) => (
            <View
              key={i}
              className={`w-2 h-2 rounded-full ${i === activeIndex ? 'bg-brand-orange' : 'bg-gray-300'}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: post, isLoading } = useQuery<Post>({
    queryKey: ['post', id],
    queryFn: () => apiRequest<Post>(`/posts/${id}`),
  });

  const claimMutation = useMutation({
    mutationFn: () => apiRequest(`/posts/${id}/claim`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post', id] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      Alert.alert('Claimed!', 'You claimed this item. Go get it!');
    },
    onError: (err: any) => Alert.alert('Failed', err.message),
  });

  const expireMutation = useMutation({
    mutationFn: () => apiRequest(`/posts/${id}/expire`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post', id] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err: any) => Alert.alert('Failed', err.message),
  });

  if (isLoading || !post) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-brand-grey">Loading...</Text>
      </View>
    );
  }

  const isAuthor = user?.id === post.author.id;
  const isAvailable = post.status === 'available';

  return (
    <ScrollView className="flex-1 bg-brand-light" contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Back button */}
      <TouchableOpacity className="pt-14 px-4 pb-2" onPress={() => router.back()}>
        <Text className="text-brand-orange">← Back</Text>
      </TouchableOpacity>

      <ImageCarousel images={post.image_urls} fallbackIcon={post.category.icon} />

      <View className="px-4">
        {/* Status badge */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-base font-medium text-brand-grey">
            {STATUS_LABELS[post.status]}
          </Text>
          <Text className="text-brand-grey text-sm">
            👁 {post.view_count} views
          </Text>
        </View>

        {/* Title */}
        <Text className="text-2xl font-bold text-brand-dark mb-2">{post.title}</Text>

        {/* Category */}
        <Text className="text-brand-grey mb-3">{post.category.icon} {post.category.label}</Text>

        {/* Description */}
        {post.description && (
          <Text className="text-brand-dark mb-4 leading-6">{post.description}</Text>
        )}

        {/* Location */}
        <View className="bg-white rounded-xl p-4 mb-4">
          <Text className="text-brand-grey text-sm">
            📍 {post.address_hint ?? `${post.lat.toFixed(4)}, ${post.lng.toFixed(4)}`}
          </Text>
          {post.distance_meters && (
            <Text className="text-brand-grey text-sm mt-1">
              {post.distance_meters < 1000
                ? `${Math.round(post.distance_meters)}m away`
                : `${(post.distance_meters / 1000).toFixed(1)}km away`}
            </Text>
          )}
        </View>

        {/* Posted by */}
        <TouchableOpacity
          className="bg-white rounded-xl p-4 mb-6 flex-row items-center"
          onPress={() => router.push(`/user/${post.author.id}`)}
        >
          <Text className="text-2xl mr-3">🦝</Text>
          <View>
            <Text className="text-brand-dark font-medium">
              {post.author.display_name ?? post.author.username}
            </Text>
            <Text className="text-brand-grey text-sm">
              Posted {new Date(post.created_at).toLocaleDateString()}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Action buttons */}
        {isAvailable && !isAuthor && (
          <TouchableOpacity
            className="bg-brand-orange rounded-2xl py-4 items-center mb-3"
            onPress={() => claimMutation.mutate()}
            disabled={claimMutation.isPending}
          >
            <Text className="text-white font-semibold text-base">
              {claimMutation.isPending ? 'Claiming...' : '📦 Mark as Taken'}
            </Text>
          </TouchableOpacity>
        )}

        {isAuthor && isAvailable && (
          <TouchableOpacity
            className="border border-gray-300 rounded-2xl py-4 items-center mb-3"
            onPress={() =>
              Alert.alert('Mark as gone?', 'This will expire your post.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Yes, it\'s gone', onPress: () => expireMutation.mutate() },
              ])
            }
          >
            <Text className="text-brand-grey font-medium">Already Gone</Text>
          </TouchableOpacity>
        )}

        {/* Report link */}
        {!isAuthor && (
          <TouchableOpacity className="items-center mt-2">
            <Text className="text-brand-grey text-sm">Report this post</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}
