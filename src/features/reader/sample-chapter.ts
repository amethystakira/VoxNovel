
import type { Chapter } from './reader.types';

export const sampleChapter: Chapter = {
  id: 'chapter-1',
  bookId: '1',
  title: 'Chapter One',
  segments: [
    {
      id: 'segment-1',
      type: 'narration',
      text: 'The room was silent. Alicia sat beside the window, staring at the rain falling outside.',
      startTime: 0,
      endTime: 8,
    },
    {
      id: 'segment-2',
      type: 'dialogue',
      speaker: 'Theo',
      text: 'You have been quiet all morning. Is something bothering you?',
      startTime: 8,
      endTime: 14,
    },
    {
      id: 'segment-3',
      type: 'narration',
      text: 'She turned slowly towards him but said nothing. Her expression revealed a mixture of fear and uncertainty.',
      startTime: 14,
      endTime: 23,
    },
    {
      id: 'segment-4',
      type: 'dialogue',
      speaker: 'Alicia',
      text: 'I need you to listen carefully.',
      startTime: 23,
      endTime: 28,
    },
    {
      id: 'segment-5',
      type: 'narration',
      text: 'Theo pulled his chair closer. For the first time, he realised that something was seriously wrong.',
      startTime: 28,
      endTime: 36,
    },
  ],
};
