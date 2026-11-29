
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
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

import { getAudioJob, getBook, getChapter, resolveApiMediaUrl, type ApiAudioJob, type ApiBook, type ApiChapter } from '@/features/api/client';
import { findSegmentAtTime, groupSegmentsIntoParagraphs, type ReaderParagraph } from '@/features/reader/audio-timeline';
import type { ReaderSegment } from '@/features/reader/reader.types';
import { getNarrationStyleLabel } from '@/features/library/narration-style';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function ReaderScreen() {
  const [clientReady, setClientReady] = useState(Platform.OS !== 'web');

  useEffect(() => {
    const frame = requestAnimationFrame(() => setClientReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!clientReady) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color="#C4B5FD" style={styles.readerSpinner} />
      </SafeAreaView>
    );
  }

  return <ReaderScreenContent />;
}

function ReaderScreenContent() {
  const { id, chapterId } = useLocalSearchParams<{ id: string; chapterId?: string }>();
  const router = useRouter();

  const player = useAudioPlayer(null, {
    updateInterval: 250,
  });

  const status = useAudioPlayerStatus(player);

  const [speed, setSpeed] = useState(1);
  const listRef = useRef<FlatList<ReaderParagraph> | null>(null);
  const [book, setBook] = useState<ApiBook | null>(null);
  const [chapter, setChapter] = useState<ApiChapter | null>(null);
  const [job, setJob] = useState<ApiAudioJob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [segments, setSegments] = useState<ReaderSegment[]>([]);
  const paragraphs = useMemo(() => groupSegmentsIntoParagraphs(segments), [segments]);

  const duration = status.duration || job?.duration || 0;
  const currentTime = status.currentTime || 0;

  const currentSegment = findSegmentAtTime(segments, currentTime);
  const currentParagraph = paragraphs.findIndex(
    (paragraph) => currentSegment >= paragraph.startIndex && currentSegment <= paragraph.endIndex,
  );

  useEffect(() => {
    player.setPlaybackRate(speed);
  }, [player, speed]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const loadReader = async () => {
      player.pause();
      setLoading(true);
      setError(null);
      try {
        const nextBook = await getBook(id);
        const requestedChapterId = chapterId ?? nextBook.chapters[0]?.id;
        if (!requestedChapterId) {
          if (active) {
            setBook(nextBook);
            setChapter(null);
            setJob(null);
            setAudioUrl(null);
            setSegments([]);
          }
          return;
        }
        const nextChapter = await getChapter(id, requestedChapterId);
        if (!active) return;
        setBook(nextBook);
        setChapter(nextChapter);
        const recentJob = nextBook.chapters.find((item) => item.id === requestedChapterId)?.jobs?.[0];
        if (recentJob?.status === 'COMPLETED') {
          const metadata = await getAudioJob(id, requestedChapterId, recentJob.id);
          if (!active) return;
          setJob(metadata);
          setAudioUrl(metadata.audioUrl);
          setSegments((metadata.segments ?? []).map((segment) => ({
            id: segment.id,
            type: segment.type === 'DIALOGUE' ? 'dialogue' : 'narration',
            text: segment.text,
            ...(segment.speaker ? { speaker: segment.speaker } : {}),
            startTime: segment.startTime,
            endTime: segment.endTime,
          })));
        } else {
          setJob(recentJob ?? null);
          setAudioUrl(null);
          setSegments([]);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load this chapter.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadReader();
    return () => { active = false; player.pause(); };
  }, [chapterId, id, player]));

  useEffect(() => {
    if (!audioUrl) return;
    player.replace(resolveApiMediaUrl(audioUrl));
    void player.seekTo(0);
  }, [audioUrl, player]);

  useEffect(() => {
    if (status.playing && currentParagraph >= 0) {
      listRef.current?.scrollToIndex({ index: currentParagraph, animated: true, viewPosition: 0.4 });
    }
  }, [currentParagraph, status.playing]);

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
  if (index < 0 || index >= segments.length) {
    return;
  }

  player.seekTo(segments[index].startTime);
};

  const cycleSpeed = () => {
    const currentIndex = SPEEDS.indexOf(speed);
    const nextIndex = (currentIndex + 1) % SPEEDS.length;

    setSpeed(SPEEDS[nextIndex]);
  };

  if (loading && !book) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color="#C4B5FD" style={styles.readerSpinner} />
      </SafeAreaView>
    );
  }

  if (!book) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>{error ?? 'Book not found.'}</Text>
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
        <Text style={styles.bookAuthor}>by {book.author || 'Unknown author'}</Text>
      </View>

      {!audioUrl ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{chapter ? 'Narration is not ready yet.' : 'This book does not have any chapters yet.'}</Text>
          {job?.status === 'PROCESSING' || job?.status === 'PENDING' ? (
            <Text style={styles.emptyText}>Audio generation is {job.progress}% complete.</Text>
          ) : job?.error ? <Text style={styles.errorText}>{job.error}</Text> : null}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <Pressable onPress={() => router.push({ pathname: '/book/[id]', params: { id } })} style={styles.generateLink}>
            <Text style={styles.generateLinkText}>Manage chapters and narration</Text>
          </Pressable>
        </View>
      ) : chapter ? (
        <>
          <FlatList
            ref={listRef}
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            showsVerticalScrollIndicator={false}
            data={paragraphs}
            extraData={currentSegment}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <Text style={styles.chapterTitle}>{chapter.title.toUpperCase()}</Text>
            }
            onScrollToIndexFailed={({ index }) => {
              listRef.current?.scrollToOffset({ offset: index * 100, animated: false });
            }}
            renderItem={({ item }) => {
              const isCurrentParagraph = currentSegment >= item.startIndex && currentSegment <= item.endIndex;
              const segmentType = item.segments[0]?.type;
              const isDialogue = segmentType === 'dialogue';
              return (
                <View
                  style={[
                    styles.segment,
                    isDialogue && styles.dialogueSegment,
                    isCurrentParagraph && styles.activeSegment,
                  ]}
                >
                  {isDialogue && item.segments[0]?.speaker && (
                    <Text style={styles.speaker}>{item.segments[0].speaker}</Text>
                  )}
                  <Text style={[styles.segmentText, isDialogue && styles.dialogueText]}>
                    {item.segments.map((segment, wordIndex) => {
                      const index = item.startIndex + wordIndex;
                      const nextWord = item.segments[wordIndex + 1]?.text;
                      const needsSpace = nextWord !== undefined && !/^[,.;:!?%…)}\]]/.test(nextWord);
                      return (
                        <Text
                          key={segment.id}
                          onPress={() => jumpToSegment(index)}
                          style={currentSegment === index ? styles.activeWord : undefined}
                        >
                          {segment.text}{needsSpace ? ' ' : ''}
                        </Text>
                      );
                    })}
                  </Text>
                  {isCurrentParagraph && (
                    <Text style={styles.playingLabel}>{status.playing ? 'NOW PLAYING' : 'CURRENT SEGMENT'}</Text>
                  )}
                </View>
              );
            }}
          />

          <View style={styles.playerContainer}>
            <View style={styles.playerTop}>
              <View>
                <Text style={styles.playerLabel}>
                  NOW PLAYING · {getNarrationStyleLabel(job?.narrationStyle).toUpperCase()}
                </Text>
                <Text style={styles.playerTitle}>
                  {segments[currentSegment]?.speaker ??
  (currentSegment === -1 ? 'Audio complete' : 'Narrator')}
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
          <Text style={styles.emptyText}>No chapter is selected.</Text>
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
  activeWord: {
    color: '#FFFFFF',
    backgroundColor: '#68538E',
    fontWeight: '700',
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
  readerSpinner: {
    flex: 1,
  },
  generateLink: {
    backgroundColor: '#29243A',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 10,
    marginTop: 14,
  },
  generateLinkText: {
    color: '#D4C8FA',
    fontSize: 12,
    fontWeight: '700',
  },
  errorText: {
    color: '#F4F4F6',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 30,
  },
});
