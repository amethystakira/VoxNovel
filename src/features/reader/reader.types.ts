
export type ReaderSegment = {
  id: string;
  type: 'narration' | 'dialogue';
  text: string;
  speaker?: string;
  startTime: number;
  endTime: number;
};

export type Chapter = {
  id: string;
  bookId: string;
  title: string;
  segments: ReaderSegment[];
};
