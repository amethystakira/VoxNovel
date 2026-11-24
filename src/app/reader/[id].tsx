
import { useEffect, useState } from 'react';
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
import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';

import { books } from '@/features/library/books';
import { sampleChapter } from '@/features/reader/sample-chapter';

const AUDIO_SOURCE = require('../../../assets/audio/test-audio.mp3');

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const player = useAudioPlayer(AUDIO_SOURCE, {
    updateInterval: 250,
  });

  const status = useAudioPlayerStatus(player);

  const [speed, setSpeed] = useState(1);

  const book = books.find((item) => item.id === id);
  const chapter = sampleChapter.bookId === id ? sampleChapter : null;
  const segments = chapter?.segments ?? [];

  const duration = status.duration || 0;
  const currentTime = status.currentTime || 0;

  const currentSegment =
    duration > 0 && segments.length > 0
      ? Math.min(
          Math.floor((currentTime / duration) * segments.length),
          segments.length - 1
        )
      : 0;

useEffect(() => {
  player.setPlaybackRate(speed);
}, [player, speed]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const togglePlayback = () => {
    if (status.playing) {
      player.pause();
      return;
    }

    if (duration > 0 && currentTime >= duration) {
      player.seekTo(0);
    }

    player.play();
  };

  const jumpToSegment = (index: number) => {
    if (index < 0 || index >= segments.length || duration <= 0) {
      return;
    }

    const segmentTime = (index / segments.length) * duration;
    player.seekTo(segmentTime);
  };

  const cycleSpeed = () => {
    const currentIndex = SPEEDS.indexOf(speed);
    const nextIndex = (currentIndex + 1) % SPEEDS.length;

    setSpeed(SPEEDS[nextIndex]);
  };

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
          <Text style={styles.chapterTitle}>
            {chapter.title.toUpperCase()}
          </Text>

          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            showsVerticalScrollIndicator={false}
          >
            {segments.map((segment, index) => (
              <Pressable
                key={segment.id}
                onPress={() => jumpToSegment(index)}
                style={[
                  styles.segment,
                  segment.type === 'dialogue' && styles.dialogueSegment,
                  currentSegment === index && styles.activeSegment,
                ]}
              >
                {segment.type === 'dialogue' && segment.speaker && (
                  <Text style={styles.speaker}>{segment.speaker}</Text>
                )}

                <Text
                  style={[
                    styles.segmentText,
                    segment.type === 'dialogue' && styles.dialogueText,
                  ]}
                >
                  {segment.text}
                </Text>

                {currentSegment === index && (
                  <Text style={styles.playingLabel}>
                    {status.playing ? 'NOW PLAYING' : 'CURRENT SEGMENT'}
                  </Text>
                )}
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.playerContainer}>
            <View style={styles.playerTop}>
              <View>
                <Text style={styles.playerLabel}>NOW PLAYING</Text>
                <Text style={styles.playerTitle}>
                  {segments[currentSegment]?.speaker ?? 'Narrator'}
                </Text>
              </View>

              <Pressable onPress={cycleSpeed} style={styles.speedButton}>
                <Text style={styles.speedText}>{speed}x</Text>
              </Pressable>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${
                      duration > 0
                        ? Math.min((currentTime / duration) * 100, 100)
                        : 0
                    }%`,
                  },
                ]}
              />
            </View>

            <View style={styles.timeRow}>
              <Text style={styles.timeText}>
                {formatTime(currentTime)}
              </Text>
              <Text style={styles.timeText}>
                {formatTime(duration)}
              </Text>
            </View>

            <View style={styles.controls}>
              <Pressable
                onPress={() => jumpToSegment(currentSegment - 1)}
                style={styles.secondaryControl}
              >
                <Text style={styles.controlText}>|‹</Text>
              </Pressable>

              <Pressable
                onPress={togglePlayback}
                style={styles.playButton}
                disabled={!status.isLoaded}
              >
                <Text style={styles.playButtonText}>
                  {status.playing ? 'Ⅱ' : '▶'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => jumpToSegment(currentSegment + 1)}
                style={styles.secondaryControl}
              >
                <Text style={styles.controlText}>›|</Text>
              </Pressable>
            </View>

            <Text style={styles.playerFooter}>
              {status.isBuffering
                ? 'Loading audio...'
                : status.isLoaded
                  ? 'Real audio playback'
                  : 'Preparing audio...'}
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            No sample chapter is available for this book yet.
          </Text>
        </View>
      )}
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
    paddingTop: 25,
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
    marginTop: 30,
    marginBottom: 20,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingBottom: 25,
  },
  segment: {
    marginBottom: 22,
    padding: 12,
    borderRadius: 8,
  },
  activeSegment: {
    backgroundColor: '#242033',
    borderLeftWidth: 3,
    borderLeftColor: '#B7A4F5',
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
  playingLabel: {
    color: '#B7A4F5',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 10,
  },
  playerContainer: {
    backgroundColor: '#1A1C24',
    borderTopWidth: 1,
    borderTopColor: '#30313B',
    paddingHorizontal: 24,
    paddingTop: 17,
    paddingBottom: 12,
  },
  playerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  playerLabel: {
    color: '#858995',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  playerTitle: {
    color: '#F4F4F6',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 5,
  },
  speedButton: {
    borderWidth: 1,
    borderColor: '#484153',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  speedText: {
    color: '#B7A4F5',
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#393A45',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    backgroundColor: '#A58BEF',
    borderRadius: 5,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  timeText: {
    color: '#858995',
    fontSize: 11,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 35,
    marginTop: 15,
  },
  secondaryControl: {
    padding: 10,
  },
  controlText: {
    color: '#D5D6DC',
    fontSize: 23,
    fontWeight: '600',
  },
  playButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#A58BEF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButtonText: {
    color: '#17131F',
    fontSize: 22,
    fontWeight: '700',
  },
  playerFooter: {
    color: '#777C89',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 12,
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
  errorText: {
    color: '#F4F4F6',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 30,
  },
});
