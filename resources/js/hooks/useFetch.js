import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetches data from the API.
 *
 * Re-fetching the same query (auto refresh, refresh after saving, refresh
 * events) is done quietly: the data on screen stays until the new data
 * arrives, so the page does not flash a loader or jump. `loading` is only
 * true for the first load and when the query itself changes (new filter,
 * page or search). `refreshing` is true during a quiet re-fetch.
 */
const useFetch = (
  uri,
  params = null,
  fetchOnMount = true,
  initialData = null,
  callback = null
) => {
  const ignore = useRef(false);
  const requestId = useRef(0);
  const loadedKey = useRef(null);
  // The request on its way, so two calls in the same moment (a page asking for data
  // that the hook is already loading) send it only once.
  const inFlight = useRef(null);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState();

  const queryString = JSON.stringify(params || {});

  const handleFetch = useCallback(() => {
    const normalizedUri = String(uri || "").replace(/^\/+/, "");
    const key = normalizedUri + "?" + queryString;
    if (
      inFlight.current &&
      inFlight.current.key === key &&
      Date.now() - inFlight.current.startedAt < 300
    ) {
      return;
    }
    const quiet = loadedKey.current === key;
    const id = ++requestId.current;
    inFlight.current = { key, startedAt: Date.now() };

    if (quiet) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setError(null);
    }

    const fetchParams = params ? JSON.parse(queryString) : null;
    window.axios
      .get("/" + normalizedUri, { params: fetchParams })
      .then((response) => {
        if (id === requestId.current) inFlight.current = null;
        // Drop answers to older requests, and answers after unmount.
        if (ignore.current || id !== requestId.current) return;
        try {
          const result = callback ? callback(response) : response?.data;
          setData(result !== undefined && result !== null ? result : initialData);
          setError(null);
          loadedKey.current = key;
        } catch (e) {
          setError(e);
        }
        setLoading(false);
        setRefreshing(false);
      })
      .catch((error) => {
        if (id === requestId.current) inFlight.current = null;
        if (ignore.current || id !== requestId.current) return;
        setLoading(false);
        setRefreshing(false);
        // A failed quiet refresh keeps the data already on screen.
        if (!quiet) setError(error);
      });
  }, [uri, queryString]);

  useEffect(() => {
    ignore.current = false;
    if (fetchOnMount) {
      handleFetch();
    }

    return () => {
      ignore.current = true;
    };
  }, [handleFetch]);

  return { data, loading, refreshing, error, handleFetch, setData, setError };
};

export default useFetch;
