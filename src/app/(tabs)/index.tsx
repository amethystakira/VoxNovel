import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { listBooks, type ApiBook } from '@/features/api/client';
import { readRecentBookId } from '@/features/library/recent-book';

export default function HomeScreen() {
  const router = useRouter();
  const [books, setBooks] = useState<ApiBook[]>([]);
  const [recentBook, setRecentBook] = useState<ApiBook | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextBooks, recentBookId] = await Promise.all([listBooks(), readRecentBookId()]);
      setBooks(nextBooks);
      setRecentBook(nextBooks.find((book) => book.id === recentBookId) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your books.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadBooks();
  }, [loadBooks]));

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return books;
    return books.filter((book) => `${book.title} ${book.author ?? ''}`.toLowerCase().includes(query));
  }, [books, search]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <FlatList
        data={filteredBooks}
        keyExtractor={(book) => book.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadBooks()} tintColor="#C4B5FD" />}
        ListHeaderComponent={(
          <>
            <View style={styles.header}>
              <View>
                <Text style={styles.logo}>VoxNovel</Text>
                <Text style={styles.tagline}>Stories that speak.</Text>
              </View>
              <Pressable style={styles.addButton} onPress={() => router.push('/book/new')}>
                <Text style={styles.addButtonText}>＋ Add book</Text>
              </Pressable>
            </View>

            <View style={styles.welcome}>
              <Text style={styles.welcomeTitle}>Your stories,{ '\n' }ready to speak.</Text>
              <Text style={styles.welcomeSubtitle}>Choose one narrator for each book, then generate and listen chapter by chapter.</Text>
            </View>

            {recentBook ? (
              <Pressable style={styles.continueCard} onPress={() => router.push({ pathname: '/book/[id]', params: { id: recentBook.id } })}>
                <Text style={styles.continueEyebrow}>PICK UP WHERE YOU LEFT OFF</Text>
                <Text style={styles.continueTitle} numberOfLines={1}>{recentBook.title}</Text>
                <Text style={styles.continueAction}>Continue to book ›</Text>
              </Pressable>
            ) : null}

            <TextInput
              style={styles.search}
              placeholder="Search your books..."
              placeholderTextColor="#858585"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your library</Text>
              <Text style={styles.count}>{books.length} {books.length === 1 ? 'book' : 'books'}</Text>
            </View>
            {error ? (
              <View style={styles.messageCard}>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable onPress={() => void loadBooks()}><Text style={styles.retry}>Try again</Text></Pressable>
              </View>
            ) : null}
            {loading && books.length === 0 ? <ActivityIndicator color="#C4B5FD" style={styles.spinner} /> : null}
          </>
        )}
        ListEmptyComponent={!loading && !error ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>{search ? 'No matching books' : 'Your library is ready'}</Text>
            <Text style={styles.emptyText}>{search ? 'Try a different title or author.' : 'Add a book and start building your audiobook library.'}</Text>
            {!search ? <Pressable style={styles.emptyButton} onPress={() => router.push('/book/new')}><Text style={styles.emptyButtonText}>Add your first book</Text></Pressable> : null}
          </View>
        ) : undefined}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${item.title}`}
            style={styles.bookCard}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: item.id } })}
          >
            <View style={[styles.cover, { backgroundColor: colorForBook(item.title) }]}>
              <Text style={styles.coverInitial}>{item.title.charAt(0).toUpperCase()}</Text>
              <Text style={styles.coverLabel}>VOXNOVEL</Text>
            </View>
            <View style={styles.bookDetails}>
              <Text style={styles.bookTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.author} numberOfLines={1}>{item.author || 'Unknown author'}</Text>
              <Text style={styles.meta}>{item.chapters.length} {item.chapters.length === 1 ? 'chapter' : 'chapters'}</Text>
              <Text style={styles.narrator} numberOfLines={1}>{item.narratorVoice ? `Narrated by ${item.narratorVoice.name}` : 'Choose a narrator to get started'}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

function colorForBook(title: string) {
  const colors = ['#35465C', '#59466F', '#705044', '#527C72', '#765B83'];
  const hash = Array.from(title).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111318' },
  listContent: { paddingHorizontal: 22, paddingBottom: 36 },
  header: { paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { color: '#FFFFFF', fontSize: 25, fontWeight: '800' },
  tagline: { color: '#999DA8', fontSize: 12, marginTop: 3 },
  addButton: { backgroundColor: '#C4B5FD', paddingVertical: 11, paddingHorizontal: 15, borderRadius: 11 },
  addButtonText: { color: '#171421', fontSize: 13, fontWeight: '800' },
  welcome: { marginTop: 32 },
  welcomeTitle: { color: '#FFFFFF', fontSize: 31, fontWeight: '800', lineHeight: 38 },
  welcomeSubtitle: { color: '#A0A3AD', fontSize: 14, lineHeight: 21, marginTop: 10 },
  continueCard: { backgroundColor: '#272434', borderColor: '#66558E', borderWidth: 1, borderRadius: 14, padding: 15, marginTop: 20 },
  continueEyebrow: { color: '#C4B5FD', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  continueTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 7 },
  continueAction: { color: '#D4C8FF', fontSize: 12, fontWeight: '700', marginTop: 9 },
  search: { backgroundColor: '#22252D', color: '#FFFFFF', marginTop: 22, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, fontSize: 14 },
  sectionHeader: { marginTop: 27, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  count: { color: '#999DA8', fontSize: 12 },
  bookCard: { backgroundColor: '#1D2028', borderRadius: 15, padding: 12, marginBottom: 13, borderWidth: 1, borderColor: '#2C2F38', flexDirection: 'row', alignItems: 'center', gap: 14 },
  cover: { width: 72, height: 94, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  coverInitial: { color: '#FFFFFF', fontSize: 38, fontWeight: '800' },
  coverLabel: { color: '#FFFFFF', fontSize: 6, fontWeight: '700', letterSpacing: 1.4, marginTop: 6 },
  bookDetails: { flex: 1 },
  bookTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  author: { color: '#A0A3AD', fontSize: 12, marginTop: 4 },
  meta: { color: '#A78BFA', fontSize: 11, marginTop: 9 },
  narrator: { color: '#9295A0', fontSize: 10, marginTop: 4 },
  chevron: { color: '#8B8D97', fontSize: 25, marginHorizontal: 2 },
  messageCard: { backgroundColor: '#34222A', padding: 14, borderRadius: 12, marginBottom: 12 },
  errorText: { color: '#F7B4BF', fontSize: 13 },
  retry: { color: '#D7C9FF', fontWeight: '700', marginTop: 9 },
  spinner: { marginVertical: 30 },
  emptyState: { paddingVertical: 30, alignItems: 'center' },
  emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  emptyText: { color: '#999DA8', fontSize: 13, textAlign: 'center', lineHeight: 20, marginTop: 7 },
  emptyButton: { backgroundColor: '#C4B5FD', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, marginTop: 16 },
  emptyButtonText: { color: '#171421', fontSize: 13, fontWeight: '700' },
});
