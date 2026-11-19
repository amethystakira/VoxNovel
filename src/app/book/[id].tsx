
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { books } from '@/features/library/books';

export default function BookDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const book = books.find((item) => item.id === id);

  if (!book) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Book not found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>Go back to Library</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>← Library</Text>
        </Pressable>

        <View style={styles.bookHeader}>
          <View
            style={[styles.bookCover, { backgroundColor: book.color }]}
          >
            <Text style={styles.coverInitial}>
              {book.title.charAt(0)}
            </Text>
            <Text style={styles.coverLabel}>VOXNOVEL</Text>
          </View>

          <Text style={styles.genre}>{book.genre}</Text>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.author}>by {book.author}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About this book</Text>
          <Text style={styles.description}>
            {book.description}
          </Text>
        </View>

        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>Your progress</Text>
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

          <Text style={styles.progressHint}>
            {book.progress > 0
              ? 'Continue where you left off.'
              : 'Start listening to this book.'}
          </Text>
        </View>

        {/* Start Reading */}
        <Pressable
          style={styles.startButton}
          onPress={() =>
            router.push({
              pathname: '/reader/[id]',
              params: { id: book.id },
            })
          }
        >
          <Text style={styles.startButtonText}>
            Start Reading →
          </Text>
        </Pressable>

        {/* Manage Characters */}
        <Pressable
          style={styles.manageButton}
          onPress={() =>
            router.push({
              pathname: '/characters/[id]',
              params: { id: book.id },
            })
          }
        >
          <Text style={styles.manageButtonText}>
            Manage Characters & Voices
          </Text>
        </Pressable>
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
    paddingBottom: 45,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
  },
  backText: {
    color: '#C4B5FD',
    fontSize: 14,
    fontWeight: '600',
  },
  bookHeader: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  bookCover: {
    width: 150,
    height: 205,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 25,
  },
  coverInitial: {
    color: '#FFFFFF',
    fontSize: 76,
    fontWeight: '800',
  },
  coverLabel: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 3,
    marginTop: 12,
  },
  genre: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    color: '#F4F4F5',
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 10,
  },
  author: {
    color: '#9295A0',
    fontSize: 14,
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#30333D',
    marginVertical: 10,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    color: '#F4F4F5',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 12,
  },
  description: {
    color: '#A1A4AE',
    fontSize: 14,
    lineHeight: 23,
  },
  progressCard: {
    backgroundColor: '#1D2028',
    borderRadius: 14,
    padding: 18,
    marginTop: 28,
    borderWidth: 1,
    borderColor: '#30333D',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  progressTitle: {
    color: '#F4F4F5',
    fontSize: 14,
    fontWeight: '600',
  },
  progressValue: {
    color: '#C4B5FD',
    fontSize: 14,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    backgroundColor: '#353844',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#A78BFA',
    borderRadius: 5,
  },
  progressHint: {
    color: '#9295A0',
    fontSize: 12,
    marginTop: 12,
  },
  startButton: {
    backgroundColor: '#A78BFA',
    paddingVertical: 17,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 25,
  },
  startButtonText: {
    color: '#171421',
    fontSize: 15,
    fontWeight: '800',
  },
  manageButton: {
    backgroundColor: '#1D2028',
    paddingVertical: 16,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#A78BFA',
  },
  manageButtonText: {
    color: '#C4B5FD',
    fontSize: 14,
    fontWeight: '700',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    color: '#F4F4F5',
    fontSize: 21,
    fontWeight: '700',
    marginBottom: 15,
  },
});
