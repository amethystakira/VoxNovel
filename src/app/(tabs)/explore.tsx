import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { listBooks, type ApiBook } from '@/features/api/client';

export default function LibraryScreen() {
  const router = useRouter();
  const [books, setBooks] = useState<ApiBook[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBooks(await listBooks());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadBooks(); }, [loadBooks]));

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? books.filter((book) => `${book.title} ${book.author ?? ''}`.toLowerCase().includes(query)) : books;
  }, [books, search]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <FlatList
        data={filtered}
        keyExtractor={(book) => book.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadBooks()} tintColor="#C4B5FD" />}
        ListHeaderComponent={(
          <>
            <View style={styles.header}>
              <View><Text style={styles.eyebrow}>YOUR COLLECTION</Text><Text style={styles.heading}>Library</Text></View>
              <Text style={styles.count}>{books.length} {books.length === 1 ? 'BOOK' : 'BOOKS'}</Text>
            </View>
            <Text style={styles.subtitle}>Your stories, all in one place.</Text>
            <TextInput style={styles.search} placeholder="Search books or authors..." placeholderTextColor="#777B86" value={search} onChangeText={setSearch} returnKeyType="search" />
            {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => void loadBooks()}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}
            {loading && books.length === 0 ? <ActivityIndicator color="#C4B5FD" style={styles.spinner} /> : null}
          </>
        )}
        ListEmptyComponent={!loading && !error ? <Text style={styles.empty}>{search ? 'No books match that search.' : 'Books you add will appear here.'}</Text> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.bookCard} onPress={() => router.push({ pathname: '/book/[id]', params: { id: item.id } })}>
            <View style={styles.cover}><Text style={styles.coverInitial}>{item.title.charAt(0).toUpperCase()}</Text></View>
            <View style={styles.bookInfo}>
              <Text style={styles.bookTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.author} numberOfLines={1}>{item.author || 'Unknown author'}</Text>
              <Text style={styles.detail}>{item.chapters.length} chapters · {item.narratorVoice?.name ?? 'No narrator'}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111318' },
  content: { padding: 22, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  eyebrow: { color: '#A78BFA', fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  heading: { color: '#F4F4F5', fontSize: 32, fontWeight: '800', marginTop: 6 },
  count: { color: '#C4B5FD', fontSize: 10, fontWeight: '700', backgroundColor: '#252331', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  subtitle: { color: '#9295A0', fontSize: 14, marginTop: 8, marginBottom: 20 },
  search: { backgroundColor: '#1D2028', borderWidth: 1, borderColor: '#30333D', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 13, color: '#FFFFFF', fontSize: 14, marginBottom: 17 },
  bookCard: { flexDirection: 'row', backgroundColor: '#1D2028', borderRadius: 15, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#2C2F38', alignItems: 'center', gap: 13 },
  cover: { width: 60, height: 78, borderRadius: 8, backgroundColor: '#59466F', justifyContent: 'center', alignItems: 'center' },
  coverInitial: { color: '#FFFFFF', fontSize: 31, fontWeight: '800' },
  bookInfo: { flex: 1 },
  bookTitle: { color: '#F4F4F5', fontSize: 15, fontWeight: '700' },
  author: { color: '#9295A0', fontSize: 12, marginTop: 5 },
  detail: { color: '#A78BFA', fontSize: 10, marginTop: 9 },
  chevron: { color: '#8B8D97', fontSize: 25 },
  empty: { color: '#9295A0', textAlign: 'center', fontSize: 13, marginTop: 35 },
  spinner: { marginVertical: 30 },
  errorCard: { backgroundColor: '#34222A', padding: 13, borderRadius: 11 },
  errorText: { color: '#F7B4BF', fontSize: 12 },
  retry: { color: '#D7C9FF', fontWeight: '700', marginTop: 8 },
});
