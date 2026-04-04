import { useRouter } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-brand-light items-center justify-center px-8">
      <Text className="text-6xl mb-4">🦝</Text>
      <Text className="text-3xl font-bold text-brand-dark mb-2">Trashcoon</Text>
      <Text className="text-base text-brand-grey text-center mb-12">
        Find useful things people are giving away.{'\n'}
        Post items you no longer need.
      </Text>

      <TouchableOpacity
        className="w-full bg-brand-orange rounded-2xl py-4 mb-4 items-center"
        onPress={() => router.push('/(auth)/sign-up')}
      >
        <Text className="text-white font-semibold text-base">Get Started</Text>
      </TouchableOpacity>

      <TouchableOpacity
        className="w-full border border-brand-grey rounded-2xl py-4 items-center"
        onPress={() => router.push('/(auth)/sign-in')}
      >
        <Text className="text-brand-dark font-semibold text-base">Sign In</Text>
      </TouchableOpacity>
    </View>
  );
}
