import { useState } from 'react';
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

import { voices } from '@/features/voices/voices';

export default function NarratorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);

  const selectedVoice = voices.find((voice) => voice.id === selectedVoiceId);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerLabel}>VOICE STUDIO</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>BOOK {id}</Text>
        <Text style={styles.title}>Choose a narrator</Text>
        <Text style={styles.subtitle}>
          One expressive voice will narrate every chapter.
        </Text>

        <View style={styles.currentCard}>
          <Text style={styles.sectionLabel}>CURRENT NARRATOR</Text>
          <Text style={styles.currentName}>
            {selectedVoice?.name ?? 'Choose a voice below'}
          </Text>
          <Text style={styles.currentDescription}>
            {selectedVoice
              ? `${selectedVoice.language} · ${selectedVoice.voiceKey}`
              : 'Your choice applies to the whole book.'}
          </Text>
        </View>

        <Text style={styles.sectionLabel}>AVAILABLE VOICES</Text>
        {voices.map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          return (
            <Pressable
              key={voice.id}
              onPress={() => setSelectedVoiceId(voice.id)}
              style={[styles.voiceOption, isSelected && styles.selectedVoiceOption]}
            >
              <View style={styles.voiceCopy}>
                <Text style={styles.voiceName}>{voice.name}</Text>
                <Text style={styles.voiceDescription}>{voice.description}</Text>
                <Text style={styles.voiceMeta}>
                  {voice.language} · {voice.gender} · Kokoro
                </Text>
              </View>
              <Text style={[styles.radio, isSelected && styles.selectedRadio]}>
                {isSelected ? '●' : '○'}
              </Text>
            </Pressable>
          );
        })}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#292C35',
  },
  headerLabel: {
    color: '#9295A0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  backText: {
    color: '#C4B5FD',
    fontSize: 15,
    fontWeight: '600',
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  eyebrow: {
    color: '#9295A0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 16,
  },
  title: {
    color: '#F4F4F5',
    fontSize: 29,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: '#A7A9B2',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 24,
  },
  currentCard: {
    backgroundColor: '#1A1C23',
    borderColor: '#343744',
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
  },
  sectionLabel: {
    color: '#9295A0',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  currentName: {
    color: '#F4F4F5',
    fontSize: 19,
    fontWeight: '700',
  },
  currentDescription: {
    color: '#A7A9B2',
    fontSize: 13,
    marginTop: 5,
  },
  voiceOption: {
    backgroundColor: '#1A1C23',
    borderColor: '#292C35',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectedVoiceOption: {
    borderColor: '#9B8AFB',
    backgroundColor: '#211F31',
  },
  voiceCopy: {
    flex: 1,
    paddingRight: 16,
  },
  voiceName: {
    color: '#F4F4F5',
    fontSize: 16,
    fontWeight: '700',
  },
  voiceDescription: {
    color: '#C5C6CE',
    fontSize: 13,
    marginTop: 3,
  },
  voiceMeta: {
    color: '#858894',
    fontSize: 11,
    textTransform: 'capitalize',
    marginTop: 6,
  },
  radio: {
    color: '#646774',
    fontSize: 21,
  },
  selectedRadio: {
    color: '#C4B5FD',
  },
});
