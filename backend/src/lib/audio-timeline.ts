export type GeneratedWord = { text: string; startTime: number; endTime: number };

export function validateGeneratedTimeline(duration: number, words: GeneratedWord[]) {
  if (!Number.isFinite(duration) || duration <= 0) return "Audio duration must be a positive finite number";
  if (words.length === 0) return "Audio service returned no timestamped words";
  if (words.length > 100_000) return "Audio service returned too many timestamped words";

  let previousStart = -1;
  for (const [index, word] of words.entries()) {
    if (typeof word.text !== "string" || !word.text.trim() || word.text.length > 500) {
      return `Word ${index + 1} has invalid text`;
    }
    if (!Number.isFinite(word.startTime) || !Number.isFinite(word.endTime)
      || word.startTime < 0 || word.endTime <= word.startTime || word.endTime > duration + 0.05) {
      return `Word ${index + 1} has invalid timestamps`;
    }
    if (word.startTime < previousStart) return `Word ${index + 1} is out of chronological order`;
    previousStart = word.startTime;
  }
}
