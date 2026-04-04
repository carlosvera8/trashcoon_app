export const POST_STATUSES = ['available', 'claimed', 'expired', 'removed'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const MAX_IMAGES_PER_POST = 5;
export const MAX_SEARCH_RADIUS_M = 50_000;   // 50km
export const DEFAULT_SEARCH_RADIUS_M = 5_000; // 5km
export const POST_EXPIRY_HOURS = 72;

export const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
