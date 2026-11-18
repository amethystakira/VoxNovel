
export type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  description: string;
  progress: number;
  color: string;
};

export const books: Book[] = [
  {
    id: '1',
    title: 'The Silent Patient',
    author: 'Alex Michaelides',
    genre: 'Psychological Thriller',
    description:
      'A psychological thriller about a woman who stops speaking after a violent incident and the therapist determined to uncover the truth.',
    progress: 68,
    color: '#765B83',
  },
  {
    id: '2',
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    genre: 'Fiction',
    description:
      'A young shepherd travels in search of treasure and discovers lessons about purpose, courage and following his dreams.',
    progress: 35,
    color: '#98764F',
  },
  {
    id: '3',
    title: 'Atomic Habits',
    author: 'James Clear',
    genre: 'Self Improvement',
    description:
      'A practical guide to building good habits, breaking bad ones and making small improvements over time.',
    progress: 0,
    color: '#527C72',
  },
];
