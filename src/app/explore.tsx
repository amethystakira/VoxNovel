
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  progress: number;
  color: string;
};

const books: Book[] = [
  {
    id: '1',
    title: 'The Silent Patient',
    author: 'Alex Michaelides',
    genre: 'Psychological Thriller',
    progress: 68,
    color: '#765B83',
  },
  {
    id: '2',
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    genre: 'Fiction',
    progress: 35,
    color: '#98764F',
  },
  {
    id: '3',
    title: 'Atomic Habits',
    author: 'James Clear',
    genre: 'Self Improvement',
    progress: 0,
    color: '#527C72',
  },
];

export default function LibraryScreen() {
  const [search, setSearch] = useState('');

  const filteredBooks = books.filter((book) => {
    const query = search.toLowerCase();

    return (
      book.title.toLowerCase().includes(query) ||
      book.author.toLowerCase().includes(query) ||
      book.genre.toLowerCase().includes(query)
    );
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR COLLECTION</Text>
            <Text style={styles.heading}>Library</Text>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.countText}>{books.length} BOOKS</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          Your stories, all in one place.
        </Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search books, authors or genres..."
          placeholderTextColor="#777B86"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>All books</Text>
          <Text style={styles.resultCount}>
            {filteredBooks.length} results
          </Text>
        </View>

        {filteredBooks.length > 0 ? (
          filteredBooks.map((book) => (
            <View key={book.id} style={styles.bookCard}>
              <View
                style={[
                  styles.bookCover,
                  { backgroundColor: book.color },
                ]}
              >
                <Text style={styles.coverInitial}>
                  {book.title.charAt(0)}
                </Text>
                <Text style={styles.coverLabel}>VOXNOVEL</Text>
              </View>

              <View style={styles.bookInfo}>
                <Text style={styles.genre}>{book.genre}</Text>
                <Text style={styles.bookTitle}>{book.title}</Text>
                <Text style={styles.author}>{book.author}</Text>

                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>
                    {book.progress > 0 ? 'Reading progress' : 'Not started'}
                  </Text>
                  <Text style={styles.progressValue}>
                    {book.progress}%
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${book.progress}%` },
                    ]}
                  />
                </View>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No books found</Text>
            <Text style={styles.emptyDescription}>
              Try searching with another title, author or genre.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111318',
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  eyebrow: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  heading: {
    color: '#F4F4F5',
    fontSize: 32,
    fontWeight: '800',
    marginTop: 6,
  },
  countBadge: {
    backgroundColor: '#252331',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  countText: {
    color: '#C4B5FD',
    fontSize: 10,
    fontWeight: '700',
  },
  subtitle: {
    color: '#9295A0',
    fontSize: 14,
    marginTop: 8,
    marginBottom: 24,
  },
  searchInput: {
    backgroundColor: '#1D2028',
    borderWidth: 1,
    borderColor: '#30333D',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#F4F4F5',
    fontSize: 19,
    fontWeight: '700',
  },
  resultCount: {
    color: '#858995',
    fontSize: 12,
  },
  bookCard: {
    flexDirection: 'row',
    backgroundColor: '#1D2028',
    borderRadius: 15,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#2C2F38',
  },
  bookCover: {
    width: 94,
    height: 132,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverInitial: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '800',
  },
  coverLabel: {
    color: '#FFFFFF',
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 8,
  },
  bookInfo: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 14,
  },
  genre: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  bookTitle: {
    color: '#F4F4F5',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 7,
  },
  author: {
    color: '#9295A0',
    fontSize: 12,
    marginTop: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 17,
    marginBottom: 7,
  },
  progressLabel: {
    color: '#9295A0',
    fontSize: 10,
  },
  progressValue: {
    color: '#C4B5FD',
    fontSize: 10,
    fontWeight: '700',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#353844',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#A78BFA',
    borderRadius: 5,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 55,
  },
  emptyTitle: {
    color: '#F4F4F5',
    fontSize: 17,
    fontWeight: '700',
  },
  emptyDescription: {
    color: '#9295A0',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
});
