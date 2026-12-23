import { useCallback, useEffect, useState } from 'react';
import { errorMessage, request, type PaginationMeta } from './api';

interface PaginatedState<T> {
  items: T[];
  meta: PaginationMeta | null;
  loading: boolean;
  error: string;
  refresh: () => void;
}

export function usePaginated<T>(
  url: string,
  params: Record<string, unknown>,
  page: number,
  limit = 20,
): PaginatedState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const paramsKey = JSON.stringify(params);

  const refresh = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await request<T[]>({
          method: 'GET',
          url,
          params: { ...params, page, limit },
        });
        if (!active) return;
        setItems(result.data);
        setMeta(result.meta ?? null);
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsKey, page, limit, version]);

  return { items, meta, loading, error, refresh };
}
