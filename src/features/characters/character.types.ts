
export type Voice = {
  id: string;
  name: string;
  description: string;
  gender: 'male' | 'female';
};

export type Character = {
  id: string;
  name: string;
  description: string;
  voiceId: string;
};

export type BookCharacterSet = {
  bookId: string;
  characters: Character[];
};
