export type Voice = {
  id: string;
  name: string;
  provider: 'kokoro';
  voiceKey: string;
  language: string;
  description: string;
  gender: 'male' | 'female';
};
