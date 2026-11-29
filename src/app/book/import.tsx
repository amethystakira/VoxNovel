import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  importBookFromPreview,
  previewBookImport,
  type ApiBookImportPreview,
} from '@/features/api/client';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export default function ImportBookScreen() {
  const router = useRouter();
  const uploadController = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<ApiBookImportPreview | null>(null);
  const [fileName, setFileName] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseFile = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/epub+zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/pdf', 'application/octet-stream'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('No book file was selected.');
      if (!/\.(txt|epub|docx|pdf)$/i.test(asset.name)) {
        throw new Error('Choose a plain text (.txt), EPUB (.epub), Word (.docx), or PDF (.pdf) book file.');
      }
      if (asset.size !== undefined && asset.size > MAX_UPLOAD_BYTES) {
        throw new Error('Choose a book file smaller than 25 MB.');
      }
      setPreview(null);
      setFileName(asset.name);
      setUploadProgress(0);
      setUploading(true);
      const controller = new AbortController();
      uploadController.current = controller;
      const nextPreview = await previewBookImport(asset, setUploadProgress, controller.signal);
      setPreview(nextPreview);
      setBookTitle(nextPreview.title);
      setAuthor(nextPreview.author ?? '');
    } catch (cause) {
      setPreview(null);
      if (!(cause instanceof Error && cause.name === 'AbortError')) {
        setError(cause instanceof Error ? cause.message : 'Could not read that book file.');
      }
    } finally {
      uploadController.current = null;
      setUploading(false);
    }
  };

  const importBook = async () => {
    if (!preview || importing) return;
    if (!bookTitle.trim()) {
      setError('Add a title before importing this book.');
      return;
    }
    setImporting(true);
    setError(null);
    try {
      const book = await importBookFromPreview({ token: preview.token, title: bookTitle, author: author.trim() || null });
      router.replace({ pathname: '/book/[id]', params: { id: book.id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add this book to your library.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.back} onPress={() => router.back()}><Text style={styles.backText}>‹ Add book</Text></Pressable>
        <Text style={styles.eyebrow}>YOUR LIBRARY</Text>
        <Text style={styles.title}>Import a book</Text>
        <Text style={styles.subtitle}>Choose a TXT, EPUB, DOCX, or text-based PDF file. We’ll preview its chapters before adding it to your library. Scanned PDFs need OCR first.</Text>

        <Pressable style={[styles.fileButton, (uploading || importing) && styles.disabled]} onPress={() => void chooseFile()} disabled={uploading || importing}>
          <Text style={styles.fileButtonText}>{preview ? 'Choose a different file' : 'Choose a book file'}</Text>
        </Pressable>

        {fileName ? <Text style={styles.fileName}>{fileName}</Text> : null}
        {uploading ? (
          <View style={styles.progressCard}>
            <ActivityIndicator color="#C4B5FD" />
            <Text style={styles.progressText}>{uploadProgress >= 100 ? 'Preparing your preview…' : `Uploading book… ${uploadProgress}%`}</Text>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.max(4, uploadProgress)}%` }]} /></View>
            <Pressable onPress={() => uploadController.current?.abort()}><Text style={styles.cancelUpload}>Cancel upload</Text></Pressable>
          </View>
        ) : null}

        {preview ? (
          <View style={styles.previewCard}>
            <Text style={styles.previewEyebrow}>IMPORT PREVIEW</Text>
            <Text style={styles.fieldLabel}>BOOK TITLE</Text>
            <TextInput style={styles.metadataInput} value={bookTitle} onChangeText={setBookTitle} maxLength={300} accessibilityLabel="Imported book title" />
            <Text style={styles.fieldLabel}>AUTHOR</Text>
            <TextInput style={styles.metadataInput} value={author} onChangeText={setAuthor} placeholder="Author not listed" placeholderTextColor="#777B86" maxLength={2000} accessibilityLabel="Imported book author" />
            <Text style={styles.chapterCount}>{preview.chapters.length} {preview.chapters.length === 1 ? 'chapter' : 'chapters'}</Text>
            {preview.chapters.map((chapter, index) => (
              <View key={`${index}-${chapter.title}`} style={styles.chapter}>
                <Text style={styles.chapterTitle}>{index + 1}. {chapter.title}</Text>
                <Text style={styles.chapterText} numberOfLines={3}>{chapter.previewText}</Text>
              </View>
            ))}
            <Text style={styles.expiry}>This preview is kept for 10 minutes. Import it now or choose the file again later.</Text>
            <Pressable style={[styles.importButton, importing && styles.disabled]} onPress={() => void importBook()} disabled={importing}>
              {importing ? <ActivityIndicator color="#171421" /> : <Text style={styles.importButtonText}>Add to my library</Text>}
            </Pressable>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void chooseFile()} disabled={uploading || importing}><Text style={styles.retry}>Choose a file and try again</Text></Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111318' },
  content: { padding: 22, paddingBottom: 48 },
  back: { alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 28 },
  backText: { color: '#C4B5FD', fontSize: 15, fontWeight: '600' },
  eyebrow: { color: '#A78BFA', fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  title: { color: '#F4F4F5', fontSize: 30, fontWeight: '800', marginTop: 7 },
  subtitle: { color: '#A7A9B2', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 24 },
  fileButton: { minHeight: 52, backgroundColor: '#C4B5FD', borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  fileButtonText: { color: '#171421', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  fileName: { color: '#C9CAD1', fontSize: 12, marginTop: 10, textAlign: 'center' },
  progressCard: { backgroundColor: '#1D2028', borderRadius: 16, padding: 18, marginTop: 18, gap: 11 },
  progressText: { color: '#E8E6EE', fontSize: 14, textAlign: 'center' },
  progressTrack: { height: 6, backgroundColor: '#35313F', borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: '#C4B5FD' },
  cancelUpload: { color: '#D7C9FF', fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 5 },
  previewCard: { backgroundColor: '#1D2028', borderColor: '#34313F', borderWidth: 1, borderRadius: 18, padding: 18, marginTop: 22 },
  previewEyebrow: { color: '#A78BFA', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  fieldLabel: { color: '#9295A0', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, marginTop: 16, marginBottom: 6 },
  metadataInput: { backgroundColor: '#15171D', color: '#F4F4F5', borderColor: '#3C3947', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15 },
  chapterCount: { color: '#C4B5FD', fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 6 },
  chapter: { borderTopColor: '#34313F', borderTopWidth: 1, paddingVertical: 12 },
  chapterTitle: { color: '#E8E6EE', fontSize: 14, fontWeight: '700' },
  chapterText: { color: '#999BA5', fontSize: 12, lineHeight: 18, marginTop: 5 },
  expiry: { color: '#9295A0', fontSize: 12, lineHeight: 18, marginTop: 8 },
  importButton: { minHeight: 48, backgroundColor: '#C4B5FD', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  importButtonText: { color: '#171421', fontSize: 14, fontWeight: '800' },
  errorCard: { backgroundColor: '#35242D', borderRadius: 14, padding: 16, marginTop: 18 },
  errorText: { color: '#F5AEBF', fontSize: 14, lineHeight: 20 },
  retry: { color: '#D7C9FF', fontSize: 14, fontWeight: '700', marginTop: 10 },
});
