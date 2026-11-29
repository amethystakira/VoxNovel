import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NarrationStyle } from '@/features/api/client';

const narrationStyleKey = (bookId: string) => `voxnovel:narration-style:v1:${bookId}`;
const supportedStyles = new Set<NarrationStyle>(['NATURAL', 'STORYTELLING', 'LIVELY']);

export const NARRATION_STYLE_OPTIONS: { value: NarrationStyle; label: string; detail: string }[] = [
  { value: 'NATURAL', label: 'Natural', detail: 'Balanced pace' },
  { value: 'STORYTELLING', label: 'Storytelling', detail: 'Slower, longer pauses' },
  { value: 'LIVELY', label: 'Lively', detail: 'Brisk, shorter pauses' },
];

export function getNarrationStyleLabel(style: NarrationStyle | undefined) {
  return NARRATION_STYLE_OPTIONS.find((option) => option.value === style)?.label ?? 'Natural';
}

export async function readNarrationStyle(bookId: string): Promise<NarrationStyle> {
  try {
    const serialized = await AsyncStorage.getItem(narrationStyleKey(bookId));
    if (!serialized) return 'NATURAL';
    const value: unknown = JSON.parse(serialized);
    if (value && typeof value === 'object' && 'style' in value && supportedStyles.has(value.style as NarrationStyle)) {
      return value.style as NarrationStyle;
    }
    await AsyncStorage.removeItem(narrationStyleKey(bookId));
  } catch {
    // This preference is a convenience; narration stays usable if storage is unavailable.
  }
  return 'NATURAL';
}

export async function saveNarrationStyle(bookId: string, style: NarrationStyle): Promise<void> {
  try {
    await AsyncStorage.setItem(narrationStyleKey(bookId), JSON.stringify({ style, savedAt: new Date().toISOString() }));
  } catch {
    // Do not block narration when local storage is unavailable.
  }
}
