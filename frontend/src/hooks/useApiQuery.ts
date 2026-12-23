import { useState, useEffect, useCallback } from 'react';

interface UseApiQueryResult<T> {
  data: T;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Generic hook for API data fetching with loading/error states.
 *
 * @param fetcher - Async function that returns an Axios response
 * @param defaultValue - Fallback value while loading or on error
 * @param deps - Dependency array for auto-refetch (default: [])
 */
export function useApiQuery<T>(
  fetcher: () => Promise<{ data: T }>,
  defaultValue: T,
  deps: any[] = [],
): UseApiQueryResult<T> {
  const [data, setData] = useState<T>(defaultValue);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcher()
      .then(res => {
        const d = res.data;
        // Only replace default if response has actual data
        if (d !== null && d !== undefined) {
          if (Array.isArray(d) ? d.length > 0 : typeof d === 'object' ? Object.keys(d).length > 0 : true) {
            setData(d);
          }
        }
      })
      .catch(err => {
        setError(err?.response?.data?.detail || err?.message || 'Request failed');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { fetch(); }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

export default useApiQuery;
