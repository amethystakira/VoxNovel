
export type ReaderSegment = {
  id: string;
  type: 'narration' | 'dialogue';
  text: string;
  speaker?: string;
};

export type Chapter = {
  id: string;
  bookId: string;
  title: string;
  segments: ReaderSegment[];
};
