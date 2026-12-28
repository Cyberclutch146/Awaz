// The pages this phone has made on the server, so that "Delete everything" reaches them too. Only random ids and keys.
import { ApiError, createApi } from '@awaz/shared';
import { API_URL } from './config';
import { load, save } from './db';

type Page = { id: string; key: string; at: number };
/** The server forgets by itself: three days without news, or a day after the end. */
const GONE_MS = 8 * 24 * 3600_000;
const read = (list: 'pages' | 'erase') => (load<Page[]>(list) ?? []).filter((p) => Date.now() - p.at < GONE_MS);

/** Asked before the phone's own data goes, because these lists go with it. */
export const pagesToErase = () => [...read('pages'), ...read('erase')];
export const rememberPage = (id: string, key: string) => save('pages', [...read('pages'), { id, key, at: Date.now() }]);

/** Kept until the server has said yes, so a phone without internet finishes this the next time the app opens. */
export function erasePages(pages: Page[]) {
  save('erase', [...read('erase'), ...pages]);
  finishErasing();
}

export async function finishErasing() {
  if (!API_URL) return;
  const api = createApi(API_URL);
  for (const { id, key } of read('erase')) {
    try {
      await api.erase(id, key);
    } catch (error) {
      if (error instanceof ApiError && error.worthRetrying) continue;
    }
    save('erase', read('erase').filter((p) => p.id !== id));
  }
}
