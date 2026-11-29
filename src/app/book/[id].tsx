import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  createAudioJob,
  createChapter,
  deleteBook,
  deleteChapter,
  getAudioJob,
  getBook,
  getChapter,
  updateBook,
  updateChapter,
  type ApiAudioJob,
  type ApiBook,
  type ApiChapterSummary,
  type NarrationStyle,
} from '@/features/api/client';
import { saveRecentBookId } from '@/features/library/recent-book';
import { readNarrationStyle, saveNarrationStyle } from '@/features/library/narration-style';

const ACTIVE_STATUSES = new Set(['PENDING', 'PROCESSING']);
const NARRATION_STYLES: { value: NarrationStyle; label: string; detail: string }[] = [
  { value: 'NATURAL', label: 'Natural', detail: 'Balanced pace' },
  { value: 'STORYTELLING', label: 'Storytelling', detail: 'Slower, longer pauses' },
  { value: 'LIVELY', label: 'Lively', detail: 'Brisk, shorter pauses' },
];

export default function BookDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const listRef = useRef<FlatList<ApiChapterSummary> | null>(null);
  const pollingRef = useRef(false);
  const [book, setBook] = useState<ApiBook | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Record<string, ApiAudioJob>>({});
  const [narrationStyle, setNarrationStyle] = useState<NarrationStyle>('NATURAL');
  const [narrationStyleLoaded, setNarrationStyleLoaded] = useState(false);
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterText, setChapterText] = useState('');
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [confirmChapterDeleteId, setConfirmChapterDeleteId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState(false);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookDescription, setBookDescription] = useState('');
  const [confirmBookDelete, setConfirmBookDelete] = useState(false);

  const loadBook = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const result = await getBook(id);
      setBook(result);
      setBookTitle(result.title);
      setBookAuthor(result.author ?? '');
      setBookDescription(result.description ?? '');
      setJobs(Object.fromEntries(result.chapters.flatMap((chapter) => {
        const latest = chapter.jobs?.[0];
        return latest ? [[chapter.id, latest]] : [];
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this book.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    let active = true;
    setNarrationStyleLoaded(false);
    void saveRecentBookId(id);
    void readNarrationStyle(id).then((style) => {
      if (active) {
        setNarrationStyle(style);
        setNarrationStyleLoaded(true);
      }
    });
    void loadBook();
    return () => { active = false; };
  }, [id, loadBook]));

  const chooseNarrationStyle = (style: NarrationStyle) => {
    if (!narrationStyleLoaded) return;
    setNarrationStyle(style);
    void saveNarrationStyle(id, style);
  };

  useEffect(() => {
    const pending = (book?.chapters ?? []).flatMap((chapter) => {
      const job = jobs[chapter.id] ?? chapter.jobs?.[0];
      return job && ACTIVE_STATUSES.has(job.status) ? [{ chapterId: chapter.id, jobId: job.id }] : [];
    });
    if (pending.length === 0) return;
    let active = true;
    const refreshProgress = async () => {
      if (pollingRef.current) return;
      pollingRef.current = true;
      try {
        const results = await Promise.all(pending.map(async ({ chapterId, jobId }) => ({
          chapterId,
          job: await getAudioJob(id, chapterId, jobId),
        })));
        if (!active) return;
        const completed = results.some(({ job }) => job.status === 'COMPLETED');
        setJobs((previous) => ({
          ...previous,
          ...Object.fromEntries(results.map(({ chapterId, job }) => [chapterId, job])),
        }));
        if (completed) await loadBook(false);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not refresh audio generation status.');
      } finally {
        pollingRef.current = false;
      }
    };
    const timer = setInterval(() => { void refreshProgress(); }, 1_200);
    void refreshProgress();
    return () => { active = false; clearInterval(timer); };
  }, [book?.chapters, id, jobs, loadBook]);

  const saveBook = async () => {
    if (!bookTitle.trim()) {
      setError('Book title cannot be empty.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateBook(id, { title: bookTitle.trim(), author: bookAuthor.trim() || null, description: bookDescription.trim() || null });
      setEditingBook(false);
      await loadBook(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this book.');
    } finally {
      setBusy(false);
    }
  };

  const saveChapter = async () => {
    if (!chapterTitle.trim() || !chapterText.trim()) {
      setError('Add both a chapter title and text.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editingChapterId) {
        await updateChapter(id, editingChapterId, { title: chapterTitle.trim(), text: chapterText });
      } else {
        await createChapter(id, { title: chapterTitle.trim(), text: chapterText });
      }
      setChapterTitle('');
      setChapterText('');
      setEditingChapterId(null);
      await loadBook(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this chapter.');
    } finally {
      setBusy(false);
    }
  };

  const editChapter = async (chapter: ApiChapterSummary) => {
    setBusy(true);
    setError(null);
    try {
      const fullChapter = await getChapter(id, chapter.id);
      setEditingChapterId(chapter.id);
      setChapterTitle(fullChapter.title);
      setChapterText(fullChapter.text);
      listRef.current?.scrollToEnd({ animated: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open this chapter for editing.');
    } finally {
      setBusy(false);
    }
  };

  const removeChapter = async (chapterId: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteChapter(id, chapterId);
      setConfirmChapterDeleteId(null);
      await loadBook(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this chapter.');
    } finally {
      setBusy(false);
    }
  };

  const moveChapter = async (chapter: ApiChapterSummary, order: number) => {
    setBusy(true);
    setError(null);
    try {
      await updateChapter(id, chapter.id, { order });
      await loadBook(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reorder this chapter.');
    } finally {
      setBusy(false);
    }
  };

  const removeBook = async () => {
    setBusy(true);
    try {
      await deleteBook(id);
      router.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this book.');
      setConfirmBookDelete(false);
    } finally {
      setBusy(false);
    }
  };

  const generateAudio = async (chapter: ApiChapterSummary) => {
    const currentJob = jobs[chapter.id] ?? chapter.jobs?.[0];
    if (currentJob && ACTIVE_STATUSES.has(currentJob.status)) {
      setError(null);
      return;
    }
    if (!book?.narratorVoice) {
      router.push({ pathname: '/narrator/[id]', params: { id } });
      return;
    }
    setError(null);
    try {
      const job = await createAudioJob(id, chapter.id, narrationStyle);
      setJobs((previous) => ({ ...previous, [chapter.id]: job }));
    } catch (cause) {
      const latest = await getBook(id).catch(() => null);
      if (latest) setBook(latest);
      setError(cause instanceof Error ? cause.message : 'Could not generate chapter audio.');
    }
  };

  const chapterCountLabel = useMemo(() => {
    const count = book?.chapters.length ?? 0;
    return `${count} ${count === 1 ? 'chapter' : 'chapters'}`;
  }, [book?.chapters.length]);

  const header = (
    <View>
      <Pressable style={styles.backButton} onPress={() => router.back()}><Text style={styles.backText}>‹ Library</Text></Pressable>
      {book ? (
        <>
          <View style={styles.bookHeader}>
            <View style={[styles.bookCover, { backgroundColor: '#59466F' }]}><Text style={styles.coverInitial}>{book.title.charAt(0).toUpperCase()}</Text><Text style={styles.coverLabel}>VOXNOVEL</Text></View>
            <Text style={styles.title}>{book.title}</Text>
            <Text style={styles.author}>by {book.author || 'Unknown author'}</Text>
            <Text style={styles.chapterCount}>{chapterCountLabel}</Text>
          </View>

          <View style={styles.narratorCard}>
            <View style={styles.flex}>
              <Text style={styles.eyebrow}>ONE NARRATOR FOR THIS BOOK</Text>
              <Text style={styles.narratorName}>{book.narratorVoice?.name ?? 'Choose a narrator'}</Text>
              <Text style={styles.narratorDetail}>{book.narratorVoice ? `${book.narratorVoice.language} · ${book.narratorVoice.voiceKey}` : 'Select a voice before generating audio.'}</Text>
            </View>
            <Pressable style={styles.smallButton} onPress={() => router.push({ pathname: '/narrator/[id]', params: { id } })}><Text style={styles.smallButtonText}>Change</Text></Pressable>
          </View>

          <View style={styles.deliveryCard}>
            <Text style={styles.eyebrow}>NARRATION DELIVERY</Text>
            <Text style={styles.deliveryHint}>Applies to new audio. Playback speed is controlled in the reader.</Text>
            <View style={styles.deliveryOptions}>
              {NARRATION_STYLES.map((option) => {
                const selected = narrationStyle === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => chooseNarrationStyle(option.value)}
                    disabled={!narrationStyleLoaded}
                    style={[styles.deliveryOption, selected && styles.selectedDeliveryOption, !narrationStyleLoaded && styles.busyButton]}
                  >
                    <Text style={[styles.deliveryName, selected && styles.selectedDeliveryName]}>{option.label}</Text>
                    <Text style={styles.deliveryDetail}>{option.detail}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.actionsRow}>
            <Pressable style={styles.outlineButton} onPress={() => setEditingBook((value) => !value)}><Text style={styles.outlineButtonText}>{editingBook ? 'Close book edit' : 'Edit book'}</Text></Pressable>
            <Pressable style={styles.outlineButton} onPress={() => setConfirmBookDelete((value) => !value)}><Text style={styles.dangerText}>{confirmBookDelete ? 'Cancel delete' : 'Delete book'}</Text></Pressable>
          </View>
          {editingBook ? (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Edit book details</Text>
              <TextInput style={styles.input} value={bookTitle} onChangeText={setBookTitle} placeholder="Title" placeholderTextColor="#777B86" maxLength={300} />
              <TextInput style={styles.input} value={bookAuthor} onChangeText={setBookAuthor} placeholder="Author" placeholderTextColor="#777B86" maxLength={2000} />
              <TextInput style={[styles.input, styles.multiline]} value={bookDescription} onChangeText={setBookDescription} placeholder="Description" placeholderTextColor="#777B86" maxLength={20000} multiline textAlignVertical="top" />
              <Pressable style={styles.primaryButton} disabled={busy} onPress={() => void saveBook()}><Text style={styles.primaryButtonText}>Save book details</Text></Pressable>
            </View>
          ) : null}
          {confirmBookDelete ? (
            <View style={styles.confirmCard}>
              <Text style={styles.confirmText}>Delete “{book.title}” and all its chapters and jobs?</Text>
              <Pressable style={styles.deleteButton} disabled={busy} onPress={() => void removeBook()}><Text style={styles.primaryButtonText}>Confirm delete</Text></Pressable>
            </View>
          ) : null}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Chapters</Text>
            <Text style={styles.chapterCount}>{chapterCountLabel}</Text>
          </View>
        </>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {loading && !book ? <ActivityIndicator color="#C4B5FD" style={styles.spinner} /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          data={book?.chapters ?? []}
          keyExtractor={(chapter) => chapter.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadBook()} tintColor="#C4B5FD" />}
          ListHeaderComponent={header}
          ListEmptyComponent={book && !loading ? <Text style={styles.emptyText}>Add your first chapter below.</Text> : undefined}
          ListFooterComponent={book ? (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>{editingChapterId ? 'Edit chapter' : 'Add a chapter'}</Text>
              <TextInput style={styles.input} value={chapterTitle} onChangeText={setChapterTitle} placeholder="Chapter title" placeholderTextColor="#777B86" maxLength={300} />
              <TextInput style={[styles.input, styles.multiline]} value={chapterText} onChangeText={setChapterText} placeholder="Paste or write chapter text..." placeholderTextColor="#777B86" maxLength={900000} multiline textAlignVertical="top" />
              {editingChapterId ? <Pressable style={styles.cancelButton} onPress={() => { setEditingChapterId(null); setChapterTitle(''); setChapterText(''); }}><Text style={styles.outlineButtonText}>Cancel chapter edit</Text></Pressable> : null}
              <Pressable style={styles.primaryButton} disabled={busy} onPress={() => void saveChapter()}><Text style={styles.primaryButtonText}>{editingChapterId ? 'Save chapter' : 'Add chapter'}</Text></Pressable>
            </View>
          ) : undefined}
          renderItem={({ item, index }) => {
            const job = jobs[item.id] ?? item.jobs?.[0];
            const active = job ? ACTIVE_STATUSES.has(job.status) : false;
            const completed = job?.status === 'COMPLETED' && Boolean(job.audioUrl);
            return (
              <View style={styles.chapterCard}>
                <View style={styles.chapterHeading}>
                  <View style={styles.chapterNumber}><Text style={styles.chapterNumberText}>{String(index + 1).padStart(2, '0')}</Text></View>
                  <View style={styles.flex}>
                    <Text style={styles.chapterTitle}>{item.title}</Text>
                    <Text style={styles.jobStatus}>{job ? statusLabel(job) : 'Audio not generated'}</Text>
                  </View>
                </View>
                {active ? (
                  <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.max(job.progress, 4)}%` }]} /></View>
                ) : null}
                {job?.error ? <Text style={styles.jobError}>{job.error}</Text> : null}
                <View style={styles.chapterActions}>
                  {index > 0 ? <Pressable accessibilityRole="button" accessibilityLabel={`Move ${item.title} earlier`} disabled={busy} style={styles.reorderButton} onPress={() => void moveChapter(item, index - 1)}><Text style={styles.reorderText}>↑</Text></Pressable> : null}
                  {index < (book?.chapters.length ?? 0) - 1 ? <Pressable accessibilityRole="button" accessibilityLabel={`Move ${item.title} later`} disabled={busy} style={styles.reorderButton} onPress={() => void moveChapter(item, index + 1)}><Text style={styles.reorderText}>↓</Text></Pressable> : null}
                  <Pressable style={styles.smallButton} onPress={() => void editChapter(item)}><Text style={styles.smallButtonText}>Edit</Text></Pressable>
                  {completed ? <Pressable style={styles.smallButton} onPress={() => router.push({ pathname: '/reader/[id]', params: { id, chapterId: item.id } })}><Text style={styles.smallButtonText}>Listen</Text></Pressable> : null}
                  <Pressable style={[styles.generateButton, active && styles.busyButton]} disabled={active} onPress={() => void generateAudio(item)}>
                    <Text style={styles.generateButtonText}>{active ? `${job.progress}%` : job?.status === 'FAILED' || job?.status === 'OUTDATED' ? 'Retry audio' : completed ? 'Regenerate' : 'Generate audio'}</Text>
                  </Pressable>
                  <Pressable style={styles.deleteChapterButton} onPress={() => setConfirmChapterDeleteId(confirmChapterDeleteId === item.id ? null : item.id)}><Text style={styles.dangerText}>Delete</Text></Pressable>
                </View>
                {confirmChapterDeleteId === item.id ? (
                  <View style={styles.confirmRow}>
                    <Text style={styles.confirmText}>Delete this chapter?</Text>
                    <Pressable onPress={() => void removeChapter(item.id)}><Text style={styles.dangerText}>Confirm</Text></Pressable>
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function statusLabel(job: ApiAudioJob) {
  const style = NARRATION_STYLES.find((option) => option.value === job.narrationStyle)?.label ?? 'Natural';
  if (job.status === 'PENDING') return `${style} · waiting for narration service`;
  if (job.status === 'PROCESSING') return `${style} · generating audio · ${job.progress}%`;
  if (job.status === 'COMPLETED') return `${style} · ${job.duration?.toFixed(1) ?? 'Ready'} seconds · narration ready`;
  if (job.status === 'OUTDATED') return `${style} · chapter text changed · regenerate audio`;
  return `${style} · generation failed · retry available`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111318' },
  content: { padding: 20, paddingBottom: 40 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 9 },
  backText: { color: '#C4B5FD', fontSize: 15, fontWeight: '600' },
  bookHeader: { alignItems: 'center', paddingTop: 15, paddingBottom: 20 },
  bookCover: { width: 102, height: 136, borderRadius: 11, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  coverInitial: { color: '#FFFFFF', fontSize: 48, fontWeight: '800' },
  coverLabel: { color: '#FFFFFF', fontSize: 7, fontWeight: '700', letterSpacing: 1.8, marginTop: 5 },
  title: { color: '#F4F4F5', fontSize: 25, fontWeight: '800', textAlign: 'center' },
  author: { color: '#9295A0', fontSize: 13, marginTop: 6 },
  chapterCount: { color: '#9C92C7', fontSize: 11, marginTop: 7 },
  narratorCard: { backgroundColor: '#1D2028', borderRadius: 14, padding: 15, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#343744' },
  flex: { flex: 1 },
  eyebrow: { color: '#9295A0', fontSize: 9, fontWeight: '700', letterSpacing: 1.2 },
  narratorName: { color: '#F4F4F5', fontSize: 16, fontWeight: '700', marginTop: 5 },
  narratorDetail: { color: '#A7A9B2', fontSize: 11, marginTop: 4 },
  deliveryCard: { backgroundColor: '#1A1C23', borderColor: '#343744', borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 10 },
  deliveryHint: { color: '#9295A0', fontSize: 10, lineHeight: 15, marginTop: 5 },
  deliveryOptions: { flexDirection: 'row', gap: 7, marginTop: 12 },
  deliveryOption: { flex: 1, minHeight: 54, borderRadius: 10, borderWidth: 1, borderColor: '#343744', backgroundColor: '#22252D', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  selectedDeliveryOption: { borderColor: '#C4B5FD', backgroundColor: '#302A40' },
  deliveryName: { color: '#C6C7CE', fontSize: 11, fontWeight: '800' },
  selectedDeliveryName: { color: '#E3D9FF' },
  deliveryDetail: { color: '#9295A0', fontSize: 8, textAlign: 'center', marginTop: 3 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  outlineButton: { backgroundColor: '#1D2028', borderWidth: 1, borderColor: '#343744', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 13 },
  outlineButtonText: { color: '#D8D1F4', fontSize: 11, fontWeight: '700' },
  dangerText: { color: '#F0AAB2', fontSize: 11, fontWeight: '700' },
  smallButton: { backgroundColor: '#302A40', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 9 },
  smallButtonText: { color: '#D7C9FF', fontSize: 11, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 25, marginBottom: 12 },
  sectionTitle: { color: '#F4F4F5', fontSize: 18, fontWeight: '700' },
  chapterCard: { backgroundColor: '#1D2028', borderColor: '#2D303A', borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
  chapterHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  chapterNumber: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#302A40', justifyContent: 'center', alignItems: 'center' },
  chapterNumberText: { color: '#C4B5FD', fontSize: 11, fontWeight: '800' },
  chapterTitle: { color: '#F4F4F5', fontSize: 14, fontWeight: '700' },
  jobStatus: { color: '#9295A0', fontSize: 10, marginTop: 4 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#383A44', overflow: 'hidden', marginTop: 12 },
  progressFill: { height: '100%', backgroundColor: '#A78BFA', borderRadius: 4 },
  jobError: { color: '#F0AAB2', fontSize: 11, marginTop: 9 },
  chapterActions: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 12 },
  reorderButton: { backgroundColor: '#2B2D37', paddingVertical: 6, paddingHorizontal: 9, borderRadius: 8 },
  reorderText: { color: '#E5E2EF', fontSize: 12, fontWeight: '800' },
  generateButton: { backgroundColor: '#C4B5FD', paddingVertical: 9, paddingHorizontal: 11, borderRadius: 9 },
  generateButtonText: { color: '#171421', fontSize: 10, fontWeight: '800' },
  busyButton: { opacity: 0.6 },
  deleteChapterButton: { paddingVertical: 8, paddingHorizontal: 7 },
  confirmCard: { backgroundColor: '#34222A', padding: 13, borderRadius: 11, marginTop: 11 },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#41404A' },
  confirmText: { color: '#F1E6E8', fontSize: 12, flex: 1, marginRight: 10 },
  deleteButton: { backgroundColor: '#9B3D4A', borderRadius: 9, padding: 10, alignItems: 'center', marginTop: 10 },
  formCard: { backgroundColor: '#1A1C23', borderColor: '#343744', borderWidth: 1, borderRadius: 15, padding: 15, marginTop: 14 },
  formTitle: { color: '#F4F4F5', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  input: { backgroundColor: '#22252D', borderColor: '#343744', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: '#F4F4F5', fontSize: 14, marginTop: 10 },
  multiline: { minHeight: 160, paddingTop: 12 },
  primaryButton: { backgroundColor: '#C4B5FD', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 12 },
  primaryButtonText: { color: '#171421', fontSize: 12, fontWeight: '800' },
  cancelButton: { paddingVertical: 11, alignItems: 'center', marginTop: 6 },
  error: { color: '#F7B4BF', fontSize: 12, marginTop: 12, marginBottom: 4 },
  emptyText: { color: '#9295A0', fontSize: 13, textAlign: 'center', paddingVertical: 24 },
  spinner: { marginVertical: 40 },
});
