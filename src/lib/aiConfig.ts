
const GEMINI_KEY_STORAGE = 'nanto_gemini_api_key';

export function getGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  const value = key.trim();

  if (!value) {
    throw new Error('Introduce una API Key válida.');
  }

  localStorage.setItem(GEMINI_KEY_STORAGE, value);
}

export function removeGeminiApiKey(): void {
  localStorage.removeItem(GEMINI_KEY_STORAGE);
}

export function hasGeminiApiKey(): boolean {
  return Boolean(getGeminiApiKey());
}
