import * as Location from 'expo-location';
import { create } from 'zustand';

interface LocationState {
  lat: number | null;
  lng: number | null;
  searchRadius: number;         // meters
  permissionStatus: string | null;
  requestPermissionAndLocate: () => Promise<void>;
  setSearchRadius: (radius: number) => void;
}

// Default to a central NYC location until the user grants permission
const DEFAULT_LAT = 40.7484;
const DEFAULT_LNG = -73.9967;

export const useLocationStore = create<LocationState>((set, get) => ({
  lat: null,
  lng: null,
  searchRadius: 5000,   // 5km default
  permissionStatus: null,

  requestPermissionAndLocate: async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    set({ permissionStatus: status });

    if (status !== 'granted') {
      // Fall back to defaults so the map still loads
      set({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
      return;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    set({ lat: location.coords.latitude, lng: location.coords.longitude });
  },

  setSearchRadius: (radius) => set({ searchRadius: radius }),
}));
