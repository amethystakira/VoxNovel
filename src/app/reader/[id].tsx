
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

export default function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const book = books.find((item) => item.id === id);

  if (!book) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Book not found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.headerLabel}>VOXNOVEL READER</Text>

        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.bookHeader}>
        <Text style={styles.bookTitle}>{book.title}</Text>
        <Text style={styles.author}>by {book.author}</Text>
      </View>

      <View style={styles.chapterHeader}>
        <Text style={styles.chapterLabel}>CHAPTER ONE</Text>
        <View style={styles.chapterDivider} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.readingContent}
      >
        <Text style={styles.paragraph}>
          The evening was unusually quiet. A gentle breeze moved through
          the trees as the last traces of sunlight disappeared beyond
          the horizon.
        </Text>

        <Text style={styles.paragraph}>
          Somewhere in the distance, a clock began to strike. The sound
          echoed through the empty streets, reminding everyone that
          another day had come to an end.
        </Text>

        <Text style={styles.paragraph}>
          He looked towards the window and wondered whether tomorrow
          would bring the answers he had been searching for.
        </Text>

        <Text style={styles.paragraph}>
          "I think we should leave before it gets too late," she said
          quietly.
        </Text>

        <Text style={styles.paragraph}>
          He turned around, surprised by the sudden interruption.
          For a moment, neither of them spoke.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Sample reading content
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#292C35',
  },
  backText: {
    color: '#C4B5FD',
    fontSize: 14,
    fontWeight: '600',
  },
  headerLabel: {
    color: '#858995',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  headerSpacer: {
    width: 40,
  },
  bookHeader: {
    paddingHorizontal: 25,
    paddingTop: 30,
  },
  bookTitle: {
    color: '#F4F4F5',
    fontSize: 24,
    fontWeight: '800',
  },
  author: {
    color: '#9295A0',
    fontSize: 13,
    marginTop: 7,
  },
  chapterHeader: {
    paddingHorizontal: 25,
    marginTop: 38,
    marginBottom: 25,
  },
  chapterLabel: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  chapterDivider: {
    height: 1,
    backgroundColor: '#30333D',
    marginTop: 16,
  },
  readingContent: {
    paddingHorizontal: 27,
    paddingBottom: 40,
  },
  paragraph: {
    color: '#D1D2D8',
    fontSize: 17,
    lineHeight: 32,
    marginBottom: 25,
    letterSpacing: 0.2,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#292C35',
    padding: 14,
    alignItems: 'center',
  },
  footerText: {
    color: '#777B86',
    fontSize: 11,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    color: '#F4F4F5',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 15,
  },
});
