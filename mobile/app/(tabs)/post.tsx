/**
 * POST TAB — multi-step flow for creating a new trash post.
 *
 * Step 1: Pick photos (camera or gallery)
 * Step 2: Fill in details (title, description, category)
 * Step 3: Confirm location (shows current GPS)
 * Step 4: Submit
 *
 * Images are uploaded directly to Supabase Storage (bypassing FastAPI)
 * to save Railway bandwidth. After upload, metadata is sent to FastAPI.
 */
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useLocationStore } from '@/stores/locationStore';
import { useAuthStore } from '@/stores/authStore';

const CATEGORIES = [
  { id: 1, slug: 'furniture',   label: 'Furniture',   icon: '🪑' },
  { id: 2, slug: 'appliances',  label: 'Appliances',  icon: '🍳' },
  { id: 3, slug: 'electronics', label: 'Electronics', icon: '📺' },
  { id: 4, slug: 'clothing',    label: 'Clothing',    icon: '👕' },
  { id: 5, slug: 'books',       label: 'Books',       icon: '📚' },
  { id: 6, slug: 'tools',       label: 'Tools',       icon: '🔧' },
  { id: 7, slug: 'sports',      label: 'Sports',      icon: '⚽' },
  { id: 8, slug: 'other',       label: 'Other',       icon: '📦' },
];

export default function PostScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { lat, lng } = useLocationStore();
  const { user } = useAuthStore();

  const [images, setImages] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function pickImages() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: 5,
    });
    if (!result.canceled) {
      setImages(result.assets.map((a) => a.uri));
    }
  }

  async function uploadImage(uri: string): Promise<string> {
    // Strip EXIF and resize to 1200px max width
    const processed = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1200 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
    );

    const fileExt = 'jpg';
    const fileName = `${user!.id}/${Date.now()}_${Math.random().toString(36).slice(2)}.${fileExt}`;

    const response = await fetch(processed.uri);
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();

    const { error } = await supabase.storage
      .from('post-images')
      .upload(fileName, arrayBuffer, { contentType: 'image/jpeg' });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('post-images')
      .getPublicUrl(fileName);

    return publicUrl;
  }

  async function handleSubmit() {
    if (!title.trim()) { Alert.alert('Add a title'); return; }
    if (!categoryId) { Alert.alert('Select a category'); return; }
    if (images.length === 0) { Alert.alert('Add at least one photo'); return; }
    if (!lat || !lng) { Alert.alert('Location unavailable'); return; }

    setSubmitting(true);
    try {
      const uploadedUrls = await Promise.all(images.map(uploadImage));

      // Create thumbnail — first image resized to 400px
      const thumb = await ImageManipulator.manipulateAsync(
        images[0],
        [{ resize: { width: 400 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );
      const thumbResponse = await fetch(thumb.uri);
      const thumbBlob = await thumbResponse.blob();
      const thumbBuffer = await thumbBlob.arrayBuffer();
      const thumbName = `${user!.id}/thumb_${Date.now()}.jpg`;
      await supabase.storage.from('post-images').upload(thumbName, thumbBuffer, { contentType: 'image/jpeg' });
      const { data: { publicUrl: thumbnailUrl } } = supabase.storage.from('post-images').getPublicUrl(thumbName);

      await apiRequest('/posts', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          category_id: categoryId,
          image_urls: uploadedUrls,
          thumbnail_url: thumbnailUrl,
          lat,
          lng,
        }),
      });

      // Invalidate map/feed cache so new post appears immediately
      queryClient.invalidateQueries({ queryKey: ['posts'] });

      Alert.alert('Posted!', 'Your item is now on the map.', [
        { text: 'OK', onPress: () => router.push('/(tabs)/') },
      ]);

      // Reset form
      setImages([]);
      setTitle('');
      setDescription('');
      setCategoryId(null);
    } catch (err: any) {
      Alert.alert('Failed to post', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-brand-light" contentContainerStyle={{ paddingBottom: 100 }}>
      <View className="pt-14 px-4 pb-4">
        <Text className="text-2xl font-bold text-brand-dark mb-6">Post an item</Text>

        {/* Photo picker */}
        <TouchableOpacity
          className="border-2 border-dashed border-gray-300 rounded-2xl h-40 items-center justify-center mb-4"
          onPress={pickImages}
        >
          {images.length > 0 ? (
            <Text className="text-brand-dark font-medium">{images.length} photo{images.length > 1 ? 's' : ''} selected ✓</Text>
          ) : (
            <>
              <Text className="text-3xl mb-2">📷</Text>
              <Text className="text-brand-grey">Tap to add photos (up to 5)</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Title */}
        <TextInput
          className="border border-gray-200 rounded-xl px-4 py-3 mb-4 text-brand-dark bg-white"
          placeholder="What is it? (e.g. Brown leather couch)"
          value={title}
          onChangeText={setTitle}
          maxLength={100}
        />

        {/* Description */}
        <TextInput
          className="border border-gray-200 rounded-xl px-4 py-3 mb-4 text-brand-dark bg-white"
          placeholder="Description (optional)"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          maxLength={1000}
        />

        {/* Category picker */}
        <Text className="text-brand-dark font-semibold mb-3">Category</Text>
        <View className="flex-row flex-wrap gap-2 mb-6">
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              className={`px-4 py-2 rounded-full border ${
                categoryId === cat.id
                  ? 'bg-brand-orange border-brand-orange'
                  : 'bg-white border-gray-200'
              }`}
              onPress={() => setCategoryId(cat.id)}
            >
              <Text className={categoryId === cat.id ? 'text-white' : 'text-brand-dark'}>
                {cat.icon} {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Location indicator */}
        <View className="bg-white rounded-xl p-4 mb-6 flex-row items-center">
          <Text className="text-2xl mr-3">📍</Text>
          <Text className="text-brand-grey text-sm flex-1">
            {lat && lng
              ? `Location: ${lat.toFixed(4)}, ${lng.toFixed(4)}`
              : 'Location unavailable'}
          </Text>
        </View>

        {/* Submit */}
        <TouchableOpacity
          className="bg-brand-orange rounded-2xl py-4 items-center"
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text className="text-white font-semibold text-base">
            {submitting ? 'Posting...' : 'Post Item'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
