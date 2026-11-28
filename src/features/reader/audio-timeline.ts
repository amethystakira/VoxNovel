import type { ReaderSegment } from './reader.types';

export type ReaderParagraph = {
  id: string;
  startIndex: number;
  endIndex: number;
  segments: ReaderSegment[];
};

/** Binary search keeps playback highlighting inexpensive for large chapters. */
export function findSegmentAtTime(segments: ReaderSegment[], currentTime: number) {
  let low = 0;
  let high = segments.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const segment = segments[middle]!;
    if (currentTime < segment.startTime) high = middle - 1;
    else if (currentTime >= segment.endTime) low = middle + 1;
    else return middle;
  }
  return -1;
}

export function groupSegmentsIntoParagraphs(segments: ReaderSegment[], maxWords = 36) {
  const paragraphs: ReaderParagraph[] = [];
  let current: ReaderSegment[] = [];
  let startIndex = 0;

  const flush = (endIndex: number) => {
    if (!current.length) return;
    paragraphs.push({ id: current[0]!.id, startIndex, endIndex, segments: current });
    current = [];
    startIndex = endIndex + 1;
  };

  segments.forEach((segment, index) => {
    const previous = current[current.length - 1];
    if (previous && (previous.type !== segment.type || previous.speaker !== segment.speaker)) {
      flush(index - 1);
    }
    if (!current.length) startIndex = index;
    current.push(segment);
    const endsSentence = /[.!?]["')\]}”’]*$/.test(segment.text.trim());
    if (endsSentence || current.length >= maxWords) flush(index);
  });
  flush(segments.length - 1);
  return paragraphs;
}
