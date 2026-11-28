import AsyncStorage from '@react-native-async-storage/async-storage';

const RECENT_BOOK_KEY = 'voxnovel:recent-book:v1';

export async function readRecentBookId(): Promise<string | null> {
  try {
    const serialized = await AsyncStorage.getItem(RECENT_BOOK_KEY);
    if (!serialized) return null;
    const value: unknown = JSON.parse(serialized);
    if (value && typeof value === 'object' && 'bookId' in value && typeof value.bookId === 'string') {
      return value.bookId;
    }
    await AsyncStorage.removeItem(RECENT_BOOK_KEY);
  } catch {
    // Local persistence is a convenience; the remote library remains usable if storage is unavailable.
  }
  return null;
}

export async function saveRecentBookId(bookId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(RECENT_BOOK_KEY, JSON.stringify({ bookId, openedAt: new Date().toISOString() }));
  } catch {
    // Do not block navigation when local persistence is unavailable.
  }
}
