/**
 * MAP TAB — the core experience.
 *
 * Shows a full-screen map with markers for available posts nearby.
 * Tapping a marker opens a bottom-sheet preview; tapping the preview
 * navigates to the post detail screen.
 */
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import { apiRequest } from '@/lib/api';
import { useLocationStore } from '@/stores/locationStore';

interface Post {
  id: string;
  title: string;
  thumbnail_url: string | null;
  lat: number;
  lng: number;
  status: string;
  category: { slug: string; icon: string };
  distance_meters: number | null;
}

interface PostListResponse {
  items: Post[];
  total_nearby: number;
}

const STATUS_COLORS: Record<string, string> = {
  available: '#22C55E',
  claimed: '#3B82F6',
  expired: '#9CA3AF',
};

export default function MapScreen() {
  const router = useRouter();
  const { lat, lng, searchRadius, requestPermissionAndLocate } = useLocationStore();
  const mapRef = useRef<MapView>(null);

  // Request location on mount
  useEffect(() => {
    if (!lat) {
      requestPermissionAndLocate();
    }
  }, []);

  const { data, isLoading, refetch } = useQuery<PostListResponse>({
    queryKey: ['posts', lat, lng, searchRadius],
    queryFn: () =>
      apiRequest<PostListResponse>(
        `/posts?lat=${lat}&lng=${lng}&radius=${searchRadius}&limit=100`
      ),
    enabled: lat !== null && lng !== null,
  });

  if (!lat || !lng) {
    return (
      <View className="flex-1 items-center justify-center bg-brand-light">
        <ActivityIndicator size="large" color="#F97316" />
        <Text className="mt-4 text-brand-grey">Getting your location...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        className="flex-1"
        initialRegion={{
          latitude: lat,
          longitude: lng,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        showsUserLocation
        showsMyLocationButton
      >
        {data?.items.map((post) => (
          <Marker
            key={post.id}
            coordinate={{ latitude: post.lat, longitude: post.lng }}
            title={post.title}
            description={post.category.icon}
            pinColor={STATUS_COLORS[post.status] ?? '#9CA3AF'}
            onCalloutPress={() => router.push(`/post/${post.id}`)}
          />
        ))}
      </MapView>

      {/* Refresh button */}
      <View className="absolute top-14 right-4">
        <TouchableOpacity
          className="bg-white rounded-full w-12 h-12 items-center justify-center shadow"
          onPress={() => refetch()}
        >
          <Text className="text-xl">{isLoading ? '⏳' : '🔄'}</Text>
        </TouchableOpacity>
      </View>

      {/* Post count badge */}
      {data && (
        <View className="absolute top-14 left-4 bg-white rounded-full px-4 py-2 shadow">
          <Text className="text-brand-grey text-sm">
            {data.total_nearby} nearby
          </Text>
        </View>
      )}

      {/* FAB — post new item */}
      <View className="absolute bottom-8 right-4">
        <TouchableOpacity
          className="bg-brand-orange rounded-full w-16 h-16 items-center justify-center shadow-lg"
          onPress={() => router.push('/(tabs)/post')}
        >
          <Text className="text-white text-3xl">+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
