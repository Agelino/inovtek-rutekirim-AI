import { useEffect, useRef, useState } from "react";
import { AppData, RecordChange } from "./types";

const POLL_MS = 3000;

type Setters = {
  [K in keyof AppData]: (update: (prev: AppData[K]) => AppData[K]) => void;
};

// Keeps the dashboard in step with the server database: local edits are saved per record,
// and orders that arrive through WhatsApp show up on the next poll.
export function useServerData() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const synced = useRef<AppData | null>(null);
  const version = useRef(0);
  const saving = useRef(0);

  useEffect(() => {
    const poll = async () => {
      if (saving.current > 0) return;
      const before = synced.current;
      try {
        const res = await fetch("/api/state");
        if (!res.ok) throw new Error();
        const next = (await res.json()) as { version: number; data: AppData };
        setError(null);
        // Skip answers that are unchanged or older than an edit made in the meantime.
        if (next.version === version.current) return;
        if (saving.current > 0 || synced.current !== before) return;
        version.current = next.version;
        synced.current = next.data;
        setData(next.data);
      } catch {
        setError("Tidak terhubung ke server. Pastikan npm run dev masih berjalan.");
      }
    };
    void poll();
    const timer = window.setInterval(poll, POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const before = synced.current;
    if (!data || !before || data === before) return;
    synced.current = data;

    const changes = (Object.keys(data) as (keyof AppData)[]).flatMap((collection) => {
      const old = new Set<unknown>(before[collection]);
      return data[collection]
        .filter((record) => !old.has(record))
        .map((record) => ({ collection, record }) as RecordChange);
    });
    if (changes.length === 0) return;

    saving.current++;
    fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    })
      .then((res) => {
        if (!res.ok) throw new Error();
      })
      .catch(() => {
        version.current = 0; // reload what the server really has
        setError("Perubahan terakhir gagal disimpan. Data dimuat ulang dari server.");
      })
      .finally(() => {
        saving.current--;
      });
  }, [data]);

  const setter =
    <K extends keyof AppData>(key: K) =>
    (update: (prev: AppData[K]) => AppData[K]) =>
      setData((prev) => prev && { ...prev, [key]: update(prev[key]) });

  return {
    data,
    error,
    setters: {
      orders: setter("orders"),
      inventory: setter("inventory"),
      deliveries: setter("deliveries"),
      logs: setter("logs"),
      sops: setter("sops"),
    } satisfies Setters,
  };
}
