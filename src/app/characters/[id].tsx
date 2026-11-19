
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { characterSets } from '@/features/characters/characters';
import { voices } from '@/features/characters/voices';

export default function CharacterManagementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const characterSet = characterSets.find(
    (item) => item.bookId === id
  );

  const [selectedVoices, setSelectedVoices] = useState<
    Record<string, string>
  >(() => {
    const initial: Record<string, string> = {};

    characterSet?.characters.forEach((character) => {
      initial[character.id] = character.voiceId;
    });

    return initial;
  });

  if (!characterSet) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>No characters found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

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
        <Text style={styles.title}>Characters & Voices</Text>

        <Text style={styles.subtitle}>
          Choose a voice for every character in your story.
        </Text>

        {characterSet.characters.map((character) => {
          const selectedVoice = voices.find(
            (voice) => voice.id === selectedVoices[character.id]
          );

          return (
            <View key={character.id} style={styles.characterCard}>
              <View style={styles.characterHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {character.name.charAt(0)}
                  </Text>
                </View>

                <View style={styles.characterInfo}>
                  <Text style={styles.characterName}>
                    {character.name}
                  </Text>
                  <Text style={styles.characterDescription}>
                    {character.description}
                  </Text>
                </View>
              </View>

              <View style={styles.selectedVoice}>
                <Text style={styles.sectionLabel}>CURRENT VOICE</Text>
                <Text style={styles.selectedVoiceName}>
                  {selectedVoice?.name ?? 'No voice assigned'}
                </Text>
                <Text style={styles.voiceDescription}>
                  {selectedVoice?.description ?? 'Select a voice below'}
                </Text>
              </View>

              <Text style={styles.sectionLabel}>AVAILABLE VOICES</Text>

              {voices.map((voice) => {
                const isSelected =
                  selectedVoices[character.id] === voice.id;

                return (
                  <Pressable
                    key={voice.id}
                    style={[
                      styles.voiceOption,
                      isSelected && styles.selectedVoiceOption,
                    ]}
                    onPress={() =>
                      setSelectedVoices((previous) => ({
                        ...previous,
                        [character.id]: voice.id,
                      }))
                    }
                  >
                    <View>
                      <Text style={styles.voiceName}>
                        {voice.name}
                      </Text>
                      <Text style={styles.voiceMeta}>
                        {voice.gender} · {voice.description}
                      </Text>
                    </View>

                    <Text style={styles.radio}>
                      {isSelected ? '●' : '○'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}

        <View style={styles.note}>
          <Text style={styles.noteText}>
            Voice assignments are currently stored locally in this screen.
            Persistent saving and voice previews will be implemented later.
          </Text>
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
  title: {
    color: '#F4F4F5',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 18,
  },
  subtitle: {
    color: '#9295A0',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 9,
    marginBottom: 25,
  },
  characterCard: {
    backgroundColor: '#1C1F27',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#30333D',
    padding: 17,
    marginBottom: 22,
  },
  characterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#514276',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
  },
  characterInfo: {
    flex: 1,
  },
  characterName: {
    color: '#F4F4F5',
    fontSize: 17,
    fontWeight: '700',
  },
  characterDescription: {
    color: '#9295A0',
    fontSize: 12,
    marginTop: 4,
  },
  selectedVoice: {
    backgroundColor: '#29243A',
    borderRadius: 10,
    padding: 13,
    marginBottom: 20,
  },
  sectionLabel: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 10,
  },
  selectedVoiceName: {
    color: '#F4F4F5',
    fontSize: 16,
    fontWeight: '700',
  },
  voiceDescription: {
    color: '#B5AEC8',
    fontSize: 12,
    marginTop: 4,
  },
  voiceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#343741',
    marginTop: 9,
  },
  selectedVoiceOption: {
    borderColor: '#A78BFA',
    backgroundColor: '#29243A',
  },
  voiceName: {
    color: '#F4F4F5',
    fontSize: 14,
    fontWeight: '600',
  },
  voiceMeta: {
    color: '#9295A0',
    fontSize: 11,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  radio: {
    color: '#B7A4F5',
    fontSize: 19,
  },
  note: {
    padding: 14,
    backgroundColor: '#1C1F27',
    borderRadius: 10,
  },
  noteText: {
    color: '#9295A0',
    fontSize: 12,
    lineHeight: 19,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
  },
  emptyTitle: {
    color: '#F4F4F5',
    fontSize: 20,
    fontWeight: '700',
  },
});
