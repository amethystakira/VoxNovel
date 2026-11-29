import { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { createBook } from '@/features/api/client';

export default function NewBookScreen() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim()) {
      setError('Add a title to create your book.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const book = await createBook({
        title: title.trim(),
        ...(author.trim() ? { author: author.trim() } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      router.replace({ pathname: '/book/[id]', params: { id: book.id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this book.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹ Library</Text></Pressable>
          <Text style={styles.eyebrow}>YOUR LIBRARY</Text>
          <Text style={styles.title}>Add a book</Text>
          <Text style={styles.subtitle}>Create a book, then add its chapters and choose one narrator.</Text>

          <Text style={styles.label}>TITLE</Text>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Book title" placeholderTextColor="#777B86" maxLength={300} returnKeyType="next" />
          <Text style={styles.label}>AUTHOR <Text style={styles.optional}>(OPTIONAL)</Text></Text>
          <TextInput style={styles.input} value={author} onChangeText={setAuthor} placeholder="Author name" placeholderTextColor="#777B86" maxLength={2000} returnKeyType="next" />
          <Text style={styles.label}>DESCRIPTION <Text style={styles.optional}>(OPTIONAL)</Text></Text>
          <TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} placeholder="A short description" placeholderTextColor="#777B86" maxLength={20000} multiline textAlignVertical="top" />

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable style={[styles.saveButton, saving && styles.disabled]} onPress={() => void save()} disabled={saving}>
            {saving ? <ActivityIndicator color="#171421" /> : <Text style={styles.saveText}>Create book</Text>}
          </Pressable>
          <View style={styles.importDivider}>
            <Text style={styles.orText}>OR</Text>
            <Pressable style={styles.importButton} onPress={() => router.push('/book/import')}>
              <Text style={styles.importButtonText}>Import a TXT, EPUB, DOCX, or PDF file</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#111318' },
  content: { padding: 22, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 28 },
  backText: { color: '#C4B5FD', fontSize: 15, fontWeight: '600' },
  eyebrow: { color: '#A78BFA', fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  title: { color: '#F4F4F5', fontSize: 30, fontWeight: '800', marginTop: 7 },
  subtitle: { color: '#A7A9B2', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 26 },
  label: { color: '#9295A0', fontSize: 10, fontWeight: '700', letterSpacing: 1.4, marginTop: 18, marginBottom: 8 },
  optional: { color: '#6F727D', fontSize: 9 },
  input: { backgroundColor: '#1D2028', color: '#F4F4F5', borderColor: '#30333D', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15 },
  multiline: { minHeight: 125, paddingTop: 14 },
  error: { color: '#F7B4BF', fontSize: 13, marginTop: 14 },
  saveButton: { backgroundColor: '#C4B5FD', borderRadius: 13, minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 25 },
  saveText: { color: '#171421', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.65 },
  importDivider: { borderTopColor: '#292C34', borderTopWidth: 1, marginTop: 24, paddingTop: 20 },
  orText: { color: '#777B86', fontSize: 10, fontWeight: '800', letterSpacing: 1.5, textAlign: 'center', marginBottom: 12 },
  importButton: { borderColor: '#57516A', borderWidth: 1, borderRadius: 13, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  importButtonText: { color: '#D7C9FF', fontSize: 14, fontWeight: '700' },
});
