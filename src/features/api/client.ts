import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, UploadType } from 'expo-file-system';

const LOCAL_API_URL = Platform.select({ android: 'http://10.0.2.2:5050', default: 'http://localhost:5050' })!;
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? LOCAL_API_URL).replace(/\/$/, '');

export type ApiVoice = {
  id: string;
  name: string;
  provider: 'kokoro';
  voiceKey: string;
  language: string;
  description: string | null;
  gender: string | null;
};

export type ApiChapterSummary = {
  id: string;
  title: string;
  order: number;
  createdAt: string;
  jobs?: ApiAudioJob[];
};

export type ApiAudioSegment = {
  id: string;
  type: 'NARRATION' | 'DIALOGUE';
  text: string;
  speaker: string | null;
  audioUrl: string | null;
  startTime: number;
  endTime: number;
  order: number;
};

export type NarrationStyle = 'NATURAL' | 'STORYTELLING' | 'LIVELY';

export type ApiChapter = ApiChapterSummary & {
  text: string;
  bookId: string;
};

export type ApiBook = {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  coverUrl: string | null;
  language: string;
  narratorVoice: ApiVoice | null;
  chapters: ApiChapterSummary[];
};

export type ApiAudioJob = {
  id: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'OUTDATED';
  narrationStyle: NarrationStyle;
  progress: number;
  error: string | null;
  audioUrl: string | null;
  duration: number | null;
  createdAt?: string;
  segments?: ApiAudioSegment[];
};

export type ApiBookImportPreview = {
  token: string;
  title: string;
  author: string | null;
  chapters: { title: string; previewText: string }[];
};

type ApiPayload<T> = { success?: boolean; data?: T; message?: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new Error(`Can't reach VoxNovel at ${API_BASE_URL}. Check the backend and device network settings.`);
  }

  const payload = await response.json().catch(() => ({})) as ApiPayload<T>;
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message ?? `Request failed (${response.status})`);
  }
  return (payload.data ?? payload) as T;
}

const json = (method: string, value?: unknown): RequestInit => ({
  method,
  ...(value === undefined ? {} : { body: JSON.stringify(value) }),
});

export const listBooks = () => request<ApiBook[]>('/api/books').then((response) => response);
export const getBook = (bookId: string) => request<ApiBook>(`/api/books/${encodeURIComponent(bookId)}`);
export const createBook = (input: { title: string; author?: string; description?: string }) =>
  request<ApiBook>('/api/books', json('POST', input));
export const updateBook = (bookId: string, input: { title?: string; author?: string | null; description?: string | null }) =>
  request<ApiBook>(`/api/books/${encodeURIComponent(bookId)}`, json('PATCH', input));
export const deleteBook = (bookId: string) =>
  request<{ message: string }>(`/api/books/${encodeURIComponent(bookId)}`, json('DELETE'));

function parseImportResponse<T>(status: number, body: string): T {
  let payload: ApiPayload<T>;
  try {
    payload = JSON.parse(body) as ApiPayload<T>;
  } catch {
    throw new Error('The server returned an unreadable book import response.');
  }
  if (status < 200 || status >= 300 || payload.success === false) {
    throw new Error(payload.message ?? `Book import failed (${status}).`);
  }
  return (payload.data ?? payload) as T;
}

export async function previewBookImport(
  asset: DocumentPicker.DocumentPickerAsset,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
) {
  const url = `${API_BASE_URL}/api/books/import/preview`;
  if (Platform.OS === 'web') {
    if (!asset.file) throw new Error('This browser could not read the selected file. Try choosing it again.');
    const form = new FormData();
    form.append('file', asset.file, asset.name);
    const result = await new Promise<{ status: number; body: string }>((resolve, reject) => {
      const request = new XMLHttpRequest();
      const cleanup = () => signal?.removeEventListener('abort', abort);
      const abort = () => request.abort();
      if (signal?.aborted) {
        const error = new Error('The book file upload was cancelled.');
        error.name = 'AbortError';
        reject(error);
        return;
      }
      signal?.addEventListener('abort', abort, { once: true });
      request.open('POST', url);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.min(95, Math.round((event.loaded / event.total) * 95)));
      };
      request.onload = () => { cleanup(); resolve({ status: request.status, body: request.responseText }); };
      request.onerror = () => { cleanup(); reject(new Error(`Can't reach VoxNovel at ${API_BASE_URL}. Check the backend and network settings.`)); };
      request.onabort = () => { cleanup(); const error = new Error('The book file upload was cancelled.'); error.name = 'AbortError'; reject(error); };
      request.send(form);
    });
    onProgress(100);
    return parseImportResponse<ApiBookImportPreview>(result.status, result.body);
  }

  const file = new File(asset.uri);
  const result = await file.createUploadTask(url, {
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: asset.mimeType ?? 'application/octet-stream',
    onProgress: ({ bytesSent, totalBytes }) => {
      if (totalBytes > 0) onProgress(Math.min(95, Math.round((bytesSent / totalBytes) * 95)));
    },
    ...(signal ? { signal } : {}),
  }).uploadAsync();
  if (!result) throw new Error('The book file upload was cancelled.');
  onProgress(100);
  return parseImportResponse<ApiBookImportPreview>(result.status, result.body);
}

export const importBookFromPreview = (input: { token: string; title: string; author: string | null }) =>
  request<{ id: string; title: string; author: string | null; chapterCount: number }>(
    '/api/books/import', json('POST', input),
  );

export const getChapter = (bookId: string, chapterId: string) =>
  request<ApiChapter>(`/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`);
export const createChapter = (bookId: string, input: { title: string; text: string }) =>
  request<ApiChapter>(`/api/books/${encodeURIComponent(bookId)}/chapters`, json('POST', input));
export const updateChapter = (bookId: string, chapterId: string, input: { title?: string; text?: string; order?: number }) =>
  request<ApiChapter>(`/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`, json('PATCH', input));
export const deleteChapter = (bookId: string, chapterId: string) =>
  request<{ message: string }>(`/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`, json('DELETE'));

export const listVoices = () => request<ApiVoice[]>('/api/voices');
export const selectNarrator = (bookId: string, voiceId: string) =>
  request<ApiBook>(`/api/books/${encodeURIComponent(bookId)}/narrator`, json('PATCH', { voiceId }));
export const createAudioJob = (bookId: string, chapterId: string, narrationStyle: NarrationStyle = 'NATURAL') =>
  request<ApiAudioJob>(
    `/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}/audio-jobs`,
    json('POST', { narrationStyle }),
  );
export const getAudioJob = (bookId: string, chapterId: string, jobId: string) =>
  request<ApiAudioJob>(`/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}/audio-jobs/${encodeURIComponent(jobId)}`);
export const listAudioJobs = (bookId: string, chapterId: string) =>
  request<ApiAudioJob[]>(`/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}/audio-jobs`);

/** Rewrite server-local media origins to the API origin reachable by this device. */
export function resolveApiMediaUrl(mediaUrl: string) {
  const pathname = mediaUrl.startsWith('/') ? mediaUrl : mediaUrl.replace(/^https?:\/\/[^/]+/i, '');
  if (pathname.startsWith('/media/audio/')) return `${API_BASE_URL}${pathname}`;
  return mediaUrl;
}
