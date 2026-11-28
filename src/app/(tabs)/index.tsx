
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const books = [
  {
    id: '1',
    title: 'The Silent Kingdom',
    author: 'A. Morgan',
    category: 'Fantasy',
    color: '#35465C',
  },
  {
    id: '2',
    title: 'Beyond the Stars',
    author: 'J. Anderson',
    category: 'Science Fiction',
    color: '#59466F',
  },
  {
    id: '3',
    title: 'The Last Promise',
    author: 'R. Williams',
    category: 'Mystery',
    color: '#705044',
  },
];

export default function HomeScreen() {
  const [search, setSearch] = useState('');

  const filteredBooks = books.filter((book) =>
    book.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>VoxNovel</Text>
            <Text style={styles.tagline}>Stories that speak.</Text>
          </View>

          <View style={styles.profile}>
            <Text style={styles.profileText}>A</Text>
          </View>
        </View>

        {/* Welcome */}
        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>
            Your next story{'\n'}starts here.
          </Text>
          <Text style={styles.welcomeSubtitle}>
            Discover stories brought to life by one expressive narrator.
          </Text>
        </View>

        {/* Search */}
        <TextInput
          style={styles.search}
          placeholder="Search your stories..."
          placeholderTextColor="#858585"
          value={search}
          onChangeText={setSearch}
        />

        {/* Continue Listening */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Continue Listening</Text>

          <View style={styles.continueCard}>
            <View style={styles.bookCover}>
              <Text style={styles.coverIcon}>V</Text>
            </View>

            <View style={styles.continueInfo}>
              <Text style={styles.bookTitle}>The Silent Kingdom</Text>
              <Text style={styles.bookAuthor}>A. Morgan</Text>
              <Text style={styles.progressText}>Chapter 3 · 35% completed</Text>

              <View style={styles.progressBar}>
                <View style={styles.progressFill} />
              </View>

              <Pressable style={styles.playButton}>
                <Text style={styles.playButtonText}>Resume Listening</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Library */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Library</Text>

          {filteredBooks.map((book) => (
            <View key={book.id} style={styles.bookRow}>
              <View
                style={[styles.smallCover, { backgroundColor: book.color }]}
              >
                <Text style={styles.smallCoverText}>V</Text>
              </View>

              <View style={styles.bookDetails}>
                <Text style={styles.bookTitle}>{book.title}</Text>
                <Text style={styles.bookAuthor}>{book.author}</Text>
                <Text style={styles.category}>{book.category}</Text>
              </View>
            </View>
          ))}

          {filteredBooks.length === 0 && (
            <Text style={styles.emptyText}>No matching stories found.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111318',
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
  },
  tagline: {
    color: '#999DA8',
    fontSize: 12,
    marginTop: 3,
  },
  profile: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#C49A6C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: {
    color: '#171717',
    fontSize: 18,
    fontWeight: '700',
  },
  welcome: {
    paddingHorizontal: 22,
    marginTop: 38,
  },
  welcomeTitle: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 42,
  },
  welcomeSubtitle: {
    color: '#A0A3AD',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
  search: {
    backgroundColor: '#22252D',
    color: '#FFFFFF',
    marginHorizontal: 22,
    marginTop: 25,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    fontSize: 14,
  },
  section: {
    marginTop: 32,
    paddingHorizontal: 22,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 17,
  },
  continueCard: {
    backgroundColor: '#22252D',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    gap: 15,
  },
  bookCover: {
    width: 100,
    height: 135,
    borderRadius: 10,
    backgroundColor: '#35465C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverIcon: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '800',
  },
  continueInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  bookTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  bookAuthor: {
    color: '#A0A3AD',
    fontSize: 12,
    marginTop: 5,
  },
  progressText: {
    color: '#C49A6C',
    fontSize: 11,
    marginTop: 13,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#444750',
    borderRadius: 4,
    marginTop: 9,
  },
  progressFill: {
    width: '35%',
    height: 4,
    backgroundColor: '#C49A6C',
    borderRadius: 4,
  },
  playButton: {
    backgroundColor: '#C49A6C',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 14,
  },
  playButtonText: {
    color: '#171717',
    fontSize: 11,
    fontWeight: '700',
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
    gap: 14,
  },
  smallCover: {
    width: 62,
    height: 78,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallCoverText: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
  },
  bookDetails: {
    flex: 1,
  },
  category: {
    color: '#C49A6C',
    fontSize: 11,
    marginTop: 7,
  },
  emptyText: {
    color: '#999DA8',
    fontSize: 13,
  },
});
