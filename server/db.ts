import { mkdirSync } from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import {
  INITIAL_DELIVERIES,
  INITIAL_INVENTORY,
  INITIAL_LOGS,
  INITIAL_ORDERS,
  INITIAL_SOPS,
} from "../src/data/initialData";
import { formatNowShort } from "../src/lib/orders";
import { ActivityLogEntry, AppData, RecordChange } from "../src/types";

const DB_PATH = process.env.DB_PATH || "data/rutekirim.db";
mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    collection TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    UNIQUE (collection, id)
  );
  CREATE TABLE IF NOT EXISTS wa_messages (
    id TEXT PRIMARY KEY,
    sender TEXT NOT NULL,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS wa_chats (
    sender TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );
`);

export const COLLECTIONS: (keyof AppData)[] = [
  "orders",
  "inventory",
  "deliveries",
  "logs",
  "sops",
];

// Starts at the clock so a server restart also looks like a new version to open dashboards.
let version = Date.now();
export const getVersion = () => version;

const upsert = db.prepare(`
  INSERT INTO records (collection, id, data) VALUES (?, ?, ?)
  ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data
`);

// Changes arrive newest first, like the lists in the UI, so insert them in reverse.
export function saveRecords(changes: RecordChange[]): void {
  db.exec("BEGIN");
  try {
    for (const { collection, record } of [...changes].reverse()) {
      upsert.run(collection, record.id, JSON.stringify(record));
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  version++;
}

export function list<K extends keyof AppData>(collection: K): AppData[K] {
  const order = collection === "sops" ? "ASC" : "DESC";
  return db
    .prepare(`SELECT data FROM records WHERE collection = ? ORDER BY seq ${order}`)
    .all(collection)
    .map((row) => JSON.parse(String(row.data))) as AppData[K];
}

export function addLog(
  entry: Omit<ActivityLogEntry, "id" | "timestamp" | "actor">,
  id = `log-${crypto.randomUUID()}`
): void {
  saveRecords([
    {
      collection: "logs",
      record: { ...entry, id, actor: "AI Agent", timestamp: formatNowShort() },
    },
  ]);
}

// Shows a problem in the terminal and in Riwayat Aktivitas. Never throws: reporting one must not cause another.
export function addProblem(action: string, detail: string, targetId = "WhatsApp", id?: string): void {
  console.error(`[${formatNowShort()}] ${action}: ${detail}`);
  try {
    addLog({ action, targetId, detail, type: "warning" }, id);
  } catch (err) {
    console.error("Riwayat Aktivitas gagal ditulis:", err);
  }
}

if (!db.prepare("SELECT 1 FROM records LIMIT 1").get()) {
  const seed = <K extends keyof AppData>(collection: K, records: AppData[K]) =>
    saveRecords(records.map((record) => ({ collection, record }) as RecordChange));
  seed("orders", INITIAL_ORDERS);
  seed("inventory", INITIAL_INVENTORY);
  seed("deliveries", INITIAL_DELIVERIES);
  seed("logs", INITIAL_LOGS);
  seed("sops", [...INITIAL_SOPS].reverse());
}
