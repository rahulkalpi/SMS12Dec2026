import { useCallback, useEffect, useState } from "react";
import api, { errorMessage } from "../api/axios";

/**
 * Load JSON from the API.  const { data, loading, error, reload } = useApi("/api/x")
 * Pass null as the url to skip loading (e.g. until a filter is chosen).
 */
export function useApi(url, { initial = null } = {}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState("");

  const load = useCallback(
    async (signal) => {
      if (!url) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await api.get(url, { signal });
        setData(res.data);
      } catch (err) {
        if (err.name !== "CanceledError") setError(errorMessage(err));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [url],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return { data, setData, loading, error, reload: () => load() };
}

// Lookups (classes, subjects, years, teachers) change rarely: cache them per session
let lookupCache = null;
let lookupPromise = null;

export function invalidateLookups() {
  lookupCache = null;
  lookupPromise = null;
}

export function useLookups() {
  const [lookups, setLookups] = useState(lookupCache);

  useEffect(() => {
    if (lookupCache) return;
    lookupPromise ??= api.get("/api/common/lookups").then((r) => (lookupCache = r.data));
    lookupPromise.then(setLookups).catch(() => {
      lookupPromise = null;
    });
  }, []);

  return lookups || { classes: [], subjects: [], academic_years: [], teachers: [] };
}
