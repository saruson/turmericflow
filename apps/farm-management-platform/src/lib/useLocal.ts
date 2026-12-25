import { useCallback, useEffect, useRef, useState } from 'react';
import { read, write } from './storage';

/** Per-user data kept privately in this browser (finance, crop records, alerts). Pass null while signed out. */
export function useLocal<T>(key: string | null, init: T): [T, (v: T | ((cur: T) => T)) => void] {
  const initRef = useRef(init);
  const [value, setValue] = useState<T>(() => (key ? read<T>(key, init) : init));
  useEffect(() => { setValue(key ? read<T>(key, initRef.current) : initRef.current); }, [key]);
  const set = useCallback((next: T | ((cur: T) => T)) => {
    setValue((cur) => {
      const out = typeof next === 'function' ? (next as (c: T) => T)(cur) : next;
      if (key) write(key, out);
      return out;
    });
  }, [key]);
  return [value, set];
}
