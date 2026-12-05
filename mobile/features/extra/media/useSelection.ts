import { useCallback, useState } from 'react';

export function useSelection() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const start = useCallback((id: string) => {
    setSelected((prev) => new Set(prev).add(id));
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  /** Drops selected ids that are no longer in `ids`, e.g. after a delete. */
  const retain = useCallback((ids: string[]) => {
    const keep = new Set(ids);
    setSelected((prev) => {
      const next = [...prev].filter((id) => keep.has(id));
      return next.length === prev.size ? prev : new Set(next);
    });
  }, []);

  return { selected, active: selected.size > 0, toggle, start, clear, retain };
}
