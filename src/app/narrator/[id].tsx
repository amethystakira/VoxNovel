import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getBook, listVoices, selectNarrator, type ApiBook, type ApiVoice } from '@/features/api/client';

export default function NarratorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [book, setBook] = useState<ApiBook | null>(null);
  const [voices, setVoices] = useState<ApiVoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingVoiceId, setSavingVoiceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getBook(id), listVoices()]).then(([nextBook, catalog]) => {
      if (!active) return;
      setBook(nextBook);
      setVoices(catalog);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load narrator voices.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id]));

  const chooseVoice = async (voice: ApiVoice) => {
    if (book?.narratorVoice?.id === voice.id) return;
    setSavingVoiceId(voice.id);
    setError(null);
    try {
      setBook(await selectNarrator(id, voice.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this narrator.');
    } finally {
      setSavingVoiceId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <FlatList
        data={voices}
        keyExtractor={(voice) => voice.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={(
          <>
            <View style={styles.header}>
              <Pressable onPress={() => router.back()}><Text style={styles.backText}>‹ Back</Text></Pressable>
              <Text style={styles.headerLabel}>VOICE STUDIO</Text>
            </View>
            <Text style={styles.eyebrow}>{book?.title ?? 'BOOK NARRATOR'}</Text>
            <Text style={styles.title}>Choose a narrator</Text>
            <Text style={styles.subtitle}>One expressive voice will narrate every chapter in this book.</Text>
            <View style={styles.currentCard}>
              <Text style={styles.sectionLabel}>CURRENT NARRATOR</Text>
              <Text style={styles.currentName}>{book?.narratorVoice?.name ?? 'No narrator selected'}</Text>
              <Text style={styles.currentDescription}>{book?.narratorVoice ? `${book.narratorVoice.language} · ${book.narratorVoice.voiceKey}` : 'Choose a voice below before generating audio.'}</Text>
            </View>
            <Text style={styles.sectionLabel}>AVAILABLE VOICES</Text>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {loading ? <ActivityIndicator color="#C4B5FD" style={styles.spinner} /> : null}
          </>
        )}
        ListEmptyComponent={!loading ? <Text style={styles.emptyText}>No voices are available from the backend.</Text> : undefined}
        renderItem={({ item }) => {
          const selected = item.id === book?.narratorVoice?.id;
          const saving = item.id === savingVoiceId;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: saving }}
              disabled={saving || loading}
              onPress={() => void chooseVoice(item)}
              style={[styles.voiceOption, selected && styles.selectedVoiceOption]}
            >
              <View style={styles.voiceCopy}>
                <Text style={styles.voiceName}>{item.name}</Text>
                <Text style={styles.voiceDescription}>{item.description || 'Kokoro narrator voice'}</Text>
                <Text style={styles.voiceMeta}>{item.language} · {item.gender ?? 'voice'} · Kokoro</Text>
              </View>
              {saving ? <ActivityIndicator color="#C4B5FD" /> : <Text style={[styles.radio, selected && styles.selectedRadio]}>{selected ? '✓' : '○'}</Text>}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111318' },
  content: { padding: 22, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 28 },
  headerLabel: { color: '#9295A0', fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  backText: { color: '#C4B5FD', fontSize: 15, fontWeight: '600' },
  eyebrow: { color: '#9295A0', fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: '#F4F4F5', fontSize: 29, fontWeight: '800', marginTop: 8 },
  subtitle: { color: '#A7A9B2', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 23 },
  currentCard: { backgroundColor: '#1A1C23', borderColor: '#343744', borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 24 },
  sectionLabel: { color: '#9295A0', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10 },
  currentName: { color: '#F4F4F5', fontSize: 19, fontWeight: '700' },
  currentDescription: { color: '#A7A9B2', fontSize: 13, marginTop: 5 },
  voiceOption: { backgroundColor: '#1A1C23', borderColor: '#292C35', borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectedVoiceOption: { borderColor: '#9B8AFB', backgroundColor: '#211F31' },
  voiceCopy: { flex: 1, paddingRight: 16 },
  voiceName: { color: '#F4F4F5', fontSize: 16, fontWeight: '700' },
  voiceDescription: { color: '#C5C6CE', fontSize: 13, marginTop: 3 },
  voiceMeta: { color: '#858894', fontSize: 11, textTransform: 'capitalize', marginTop: 6 },
  radio: { color: '#646774', fontSize: 21 },
  selectedRadio: { color: '#C4B5FD', fontWeight: '800' },
  error: { color: '#F7B4BF', fontSize: 12, marginBottom: 8 },
  spinner: { marginVertical: 22 },
  emptyText: { color: '#A7A9B2', fontSize: 13, textAlign: 'center', marginTop: 25 },
});
