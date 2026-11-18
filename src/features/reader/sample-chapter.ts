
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
    },
    {
      id: 'segment-2',
      type: 'dialogue',
      speaker: 'Theo',
      text: 'You have been quiet all morning. Is something bothering you?',
    },
    {
      id: 'segment-3',
      type: 'narration',
      text: 'She turned slowly towards him but said nothing. Her expression revealed a mixture of fear and uncertainty.',
    },
    {
      id: 'segment-4',
      type: 'dialogue',
      speaker: 'Alicia',
      text: 'I need you to listen carefully.',
    },
    {
      id: 'segment-5',
      type: 'narration',
      text: 'Theo pulled his chair closer. For the first time, he realised that something was seriously wrong.',
    },
  ],
};
