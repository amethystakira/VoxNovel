
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { books } from '@/features/library/books';
import { sampleChapter } from '@/features/reader/sample-chapter';

export default function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const book = books.find((item) => item.id === id);
  const chapter = sampleChapter.bookId === id ? sampleChapter : null;

  if (!book) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Book not found.</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <Text style={styles.headerLabel}>VOXNOVEL READER</Text>
      </View>

      <View style={styles.bookHeader}>
        <Text style={styles.bookTitle}>{book.title}</Text>
        <Text style={styles.bookAuthor}>by {book.author}</Text>
      </View>

      {chapter ? (
        <>
          <Text style={styles.chapterTitle}>{chapter.title.toUpperCase()}</Text>

          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            showsVerticalScrollIndicator={false}
          >
            {chapter.segments.map((segment) => (
              <View
                key={segment.id}
                style={[
                  styles.segment,
                  segment.type === 'dialogue' && styles.dialogueSegment,
                ]}
              >
                {segment.type === 'dialogue' && segment.speaker && (
                  <Text style={styles.speaker}>
                    {segment.speaker}
                  </Text>
                )}

                <Text
                  style={[
                    styles.segmentText,
                    segment.type === 'dialogue' && styles.dialogueText,
                  ]}
                >
                  {segment.text}
                </Text>
              </View>
            ))}
          </ScrollView>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            No sample chapter is available for this book yet.
          </Text>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Sample chapter · Audio playback coming next
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111318',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#272A32',
  },
  backButton: {
    paddingVertical: 5,
  },
  backText: {
    color: '#B7A4F5',
    fontSize: 16,
    fontWeight: '600',
  },
  headerLabel: {
    color: '#858995',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  bookHeader: {
    paddingHorizontal: 24,
    paddingTop: 30,
    alignItems: 'center',
  },
  bookTitle: {
    color: '#F4F4F6',
    fontSize: 25,
    fontWeight: '700',
    textAlign: 'center',
  },
  bookAuthor: {
    color: '#9296A2',
    fontSize: 14,
    marginTop: 8,
  },
  chapterTitle: {
    color: '#B7A4F5',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 38,
    marginBottom: 24,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingBottom: 35,
  },
  segment: {
    marginBottom: 24,
  },
  segmentText: {
    color: '#D5D6DC',
    fontSize: 17,
    lineHeight: 31,
  },
  dialogueSegment: {
    backgroundColor: '#1C1D27',
    borderLeftWidth: 3,
    borderLeftColor: '#9B83E8',
    borderRadius: 8,
    padding: 15,
  },
  speaker: {
    color: '#B7A4F5',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
    textTransform: 'uppercase',
  },
  dialogueText: {
    color: '#F0EDF9',
    fontStyle: 'italic',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    color: '#9296A2',
    fontSize: 15,
    textAlign: 'center',
  },
  footer: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#272A32',
    alignItems: 'center',
  },
  footerText: {
    color: '#777C89',
    fontSize: 12,
  },
  errorText: {
    color: '#F4F4F6',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 30,
  },
});
