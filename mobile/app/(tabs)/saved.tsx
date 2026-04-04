import { Text, View } from 'react-native';

// TODO Phase 5: implement saved posts list (same pattern as feed.tsx but hitting /users/me/saved)
export default function SavedScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-brand-light">
      <Text className="text-4xl mb-3">🔖</Text>
      <Text className="text-brand-dark font-semibold text-lg">Saved Items</Text>
      <Text className="text-brand-grey text-sm mt-1">Coming in Phase 5</Text>
    </View>
  );
}
