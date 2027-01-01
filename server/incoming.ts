import { buildOrders, NOT_MENTIONED, UNNAMED } from "../src/lib/orders";
import { ExtractionResult, Order, RecordChange } from "../src/types";
import * as bot from "./chatbot";
import { addLog, addProblem, db, list, saveRecords } from "./db";
import { extractOrder } from "./extract";

export interface IncomingMessage {
  id: string;
  sender: string; // WhatsApp address (JID) that replies are sent to
  name: string;
  body: string;
}

export type Send = (to: { sender: string; name: string }, text: string) => Promise<void>;

// A customer's conversation with the bot. Orders reach the admin only after the customer says yes.
interface Chat {
  stage: "new" | "collecting" | "confirming" | "ordered";
  text: string;
  draft: ExtractionResult | null; // what the customer was last shown, and confirms with a yes
  updatedAt: number;
  pausedUntil: number; // an admin is handling this chat by hand
}

const HOUR_MS = 3_600_000;
const CHAT_EXPIRES_MS = 12 * HOUR_MS;
const MAX_REPLIES_PER_HOUR = 30; // stops an endless exchange with another bot, which could get the number banned

const EMPTY_CHAT: Chat = { stage: "new", text: "", draft: null, updatedAt: 0, pausedUntil: 0 };

function loadChat(sender: string): Chat {
  const row = db.prepare("SELECT data FROM wa_chats WHERE sender = ?").get(sender);
  if (!row) return EMPTY_CHAT;
  const chat = JSON.parse(String(row.data)) as Chat;
  const expired = Date.now() - chat.updatedAt > CHAT_EXPIRES_MS;
  return expired ? { ...EMPTY_CHAT, pausedUntil: chat.pausedUntil } : chat;
}

function saveChat(sender: string, change: Partial<Chat>): void {
  const chat = { ...loadChat(sender), ...change, updatedAt: Date.now() };
  db.prepare("INSERT OR REPLACE INTO wa_chats (sender, data) VALUES (?, ?)").run(sender, JSON.stringify(chat));
}

// Called when an admin writes to the customer from the phone, so the bot does not talk over them.
export function pauseChat(sender: string, since = Date.now()): void {
  saveChat(sender, { stage: "ordered", text: "", draft: null, pausedUntil: since + HOUR_MS });
}

const isOpen = (o: Order) =>
  o.status === "Menunggu approval" || o.status === "Stok perlu dicek";

function findThread(sender: string) {
  const orders = list("orders");
  const waiting = orders.find(
    (o) => o.waUser === sender && o.status === "Stok perlu dicek" && o.clarificationSent
  );
  return { orders, waiting, thread: orders.filter((o) => waiting && o.waThread === waiting.waThread) };
}

// Never lose a customer message: when the AI fails, this queues it unread so the admin can handle it.
const unreadOrder = (name: string): ExtractionResult => ({
  customerName: name,
  customerType: "Ritel",
  destination: NOT_MENTIONED,
  deadline: NOT_MENTIONED,
  priority: "Sedang",
  proposedSlot: "",
  proposedCourier: "",
  missingFields: [],
  clarificationQuestion: "",
  items: [],
  hasStockConflict: true,
  hasMissingFields: true,
  matchedSop: null,
  validationSummary: "",
});

function saveOrders(
  msg: IncomingMessage,
  rawChat: string,
  extraction: ExtractionResult,
  aiError: string | null
): string[] {
  // Read again: the admin may have decided while the model was working.
  const { orders, waiting, thread } = findThread(msg.sender);
  const changes: RecordChange[] = [];
  const claimed = new Set<string>();

  if (extraction.items.length > 0 || (aiError && !waiting)) {
    let nextNumber = 1001 + orders.filter((o) => o.id.startsWith("#WA-")).length;
    const built = buildOrders(rawChat, extraction, () => "", {
      source: "WhatsApp",
      waUser: msg.sender,
      waThread: waiting?.waThread ?? msg.id,
      ...(aiError && {
        aiConfidenceNote: `Ekstraksi AI gagal, baca pesan asli. (${aiError})`,
      }),
    });
    for (const order of built) {
      const free = thread.filter((o) => !claimed.has(o.id));
      const match =
        free.find((o) => o.sku === order.sku) ?? free.find((o) => isOpen(o) && !o.itemId);
      if (match) claimed.add(match.id);
      if (match && !isOpen(match)) continue; // already decided by the admin
      changes.push({
        collection: "orders",
        record: match
          ? {
              ...order,
              id: match.id,
              createdAt: match.createdAt,
              clarificationSent: order.status === "Stok perlu dicek",
            }
          : { ...order, id: `#WA-${nextNumber++}` },
      });
    }
  }
  // Orders the model did not mention again still show the new reply.
  for (const order of thread.filter((o) => isOpen(o) && !claimed.has(o.id))) {
    changes.push({ collection: "orders", record: { ...order, rawChat } });
  }

  if (changes.length > 0) saveRecords(changes);
  const ids = changes.map((c) => c.record.id);
  const items = extraction.items.map((i) => `${i.quantity} ${i.unit} ${i.matchedName}`).join(", ");
  addLog({
    action: waiting ? "Balasan Klarifikasi WhatsApp" : "Pesanan WhatsApp Masuk",
    targetId: ids.join(", ") || msg.name,
    detail: aiError
      ? `${msg.name}: "${msg.body.slice(0, 200)}" (ekstraksi AI gagal: ${aiError}) Buka menu Pesanan.`
      : `${extraction.customerName}: ${items || msg.body.slice(0, 200)}. Menunggu admin di menu Pesanan.`,
    type: aiError || extraction.hasStockConflict ? "warning" : "ai",
  });
  return ids;
}

const repliesSent = new Map<string, number[]>();

async function reply(msg: IncomingMessage, text: string, send: Send): Promise<void> {
  const recent = (repliesSent.get(msg.sender) ?? []).filter((t) => t > Date.now() - HOUR_MS);
  if (recent.length >= MAX_REPLIES_PER_HOUR) {
    pauseChat(msg.sender);
    addProblem(
      "Balasan Otomatis Dihentikan",
      `Terlalu banyak balasan ke ${msg.name} dalam 1 jam. Bot berhenti 1 jam untuk chat ini, lanjutkan dari HP.`,
      msg.name
    );
    return;
  }
  repliesSent.set(msg.sender, [...recent, Date.now()]);
  try {
    await send(msg, text);
    addLog({
      action: "Chat Dibalas Otomatis",
      targetId: msg.name,
      detail: `${msg.name}: "${msg.body.slice(0, 120)}" → "${text.replace(/\s+/g, " ").slice(0, 160)}"`,
      type: "ai",
    });
  } catch (err) {
    addProblem("Balasan Otomatis Gagal", `${msg.name} belum menerima balasan, jawab dari HP. (${err})`, msg.name);
  }
}

function logUnanswered(msg: IncomingMessage, note = "Belum dibalas, jawab dari HP."): void {
  addLog({
    action: "Pesan WhatsApp Tanpa Pesanan",
    targetId: msg.name,
    detail: `${msg.name}: "${msg.body.slice(0, 200)}" ${note}`,
    type: "ai",
  });
}

// Whether two readings of a conversation hold the same order, so the last message added nothing.
const sameOrder = (a: ExtractionResult, b: ExtractionResult) => {
  const details = (o: ExtractionResult) =>
    JSON.stringify([o.destination, o.deadline, o.missingFields, o.items.map((i) => [i.matchedSku, i.quantity])]);
  return details(a) === details(b);
};

async function readOrder(text: string, whatsappName: string): Promise<ExtractionResult> {
  const order = await extractOrder(text, list("inventory"), list("sops").filter((s) => s.active));
  return order.customerName === UNNAMED ? { ...order, customerName: whatsappName } : order;
}

// The admin asked about an order that was already placed: the answer completes that same order.
async function continueClarification(msg: IncomingMessage, order: Order, send: Send): Promise<void> {
  const rawChat = `${order.rawChat}\nPelanggan: ${msg.body}`;
  try {
    saveOrders(msg, rawChat, await readOrder(rawChat, msg.name), null);
  } catch (err) {
    saveOrders(msg, rawChat, unreadOrder(msg.name), err instanceof Error ? err.message : String(err));
  }
  await reply(msg, bot.passedToAdmin(), send);
}

async function processMessage(msg: IncomingMessage, send: Send): Promise<void> {
  const { waiting } = findThread(msg.sender);
  if (waiting) return continueClarification(msg, waiting, send);

  const chat = loadChat(msg.sender);
  if (Date.now() < chat.pausedUntil) return logUnanswered(msg);

  const text = `${chat.text}${chat.text && "\n"}Pelanggan: ${msg.body}`;
  const closed: Partial<Chat> = { stage: "ordered", text: "", draft: null };

  if (chat.stage === "confirming" && chat.draft && bot.isYes(msg.body)) {
    const ids = saveOrders(msg, text, chat.draft, null);
    saveChat(msg.sender, closed);
    return reply(msg, bot.orderReceived(ids), send);
  }
  if (bot.wantsAdmin(msg.body)) {
    addProblem("Pelanggan Minta Admin", `${msg.name} ingin bicara dengan admin. Balas dari HP, bot berhenti 1 jam.`, msg.name);
    await reply(msg, bot.passedToAdmin(), send);
    return pauseChat(msg.sender);
  }
  if (chat.stage !== "new" && bot.isCancel(msg.body)) {
    if (chat.stage === "ordered") {
      addProblem("Pelanggan Minta Batal", `${msg.name}: "${msg.body}". Pesanan belum diubah, cek menu Pesanan.`, msg.name);
      return reply(msg, bot.passedToAdmin(), send);
    }
    saveChat(msg.sender, closed);
    return reply(msg, bot.orderDropped(), send);
  }

  // People often split one thought over several messages. Answer once, after the last one.
  const hasNewer = db
    .prepare("SELECT 1 FROM wa_messages WHERE sender = ? AND done = 0 AND rowid > (SELECT rowid FROM wa_messages WHERE id = ?)")
    .get(msg.sender, msg.id);
  if (hasNewer) return saveChat(msg.sender, { text });

  if (chat.stage === "confirming" && bot.isNo(msg.body)) return reply(msg, bot.askWhatToChange(), send);

  if (chat.stage === "ordered" && bot.isClosing(msg.body)) return logUnanswered(msg, "Hanya penutup, tidak perlu dibalas.");

  let order: ExtractionResult;
  try {
    order = await readOrder(text, msg.name);
  } catch (err) {
    console.error("WhatsApp extraction error:", err);
    saveOrders(msg, text, unreadOrder(msg.name), err instanceof Error ? err.message : String(err));
    saveChat(msg.sender, closed);
    return reply(msg, bot.systemBusy(), send);
  }

  const offTopic = bot.isOffTopic(msg.body);
  const intro = (chat.stage === "new" ? bot.greeting() : "") + (bot.asksPrice(msg.body) ? bot.priceNote() : "");
  if (order.items.length === 0) {
    saveChat(msg.sender, { stage: "collecting", text, draft: null });
    return reply(msg, intro + bot.askWhatToOrder(list("inventory"), chat.stage !== "new" && offTopic), send);
  }
  const question = bot.askMissing(order, list("inventory"));
  const answer = question ?? bot.askToConfirm(order);
  saveChat(msg.sender, {
    stage: question ? "collecting" : "confirming",
    text: `${text}\nAdmin: ${answer}`,
    draft: order,
  });
  const unchanged = offTopic && chat.draft && sameOrder(chat.draft, order);
  return reply(msg, intro + (unchanged ? bot.offTopicNote() : "") + answer, send);
}

// shortcut: one message at a time for all customers, use a queue per customer when many chat at once.
let queue: Promise<void> = Promise.resolve();
export function enqueue(msg: IncomingMessage, send: Send): void {
  queue = queue
    .then(() => processMessage(msg, send))
    .then(() => {
      db.prepare("UPDATE wa_messages SET done = 1 WHERE id = ?").run(msg.id);
    })
    .catch((err) =>
      addProblem(
        "Pesan WhatsApp Gagal Diproses",
        `Pesan dari ${msg.name} belum menjadi pesanan. Cek di HP, atau jalankan ulang server untuk mencoba lagi. (${err})`,
        msg.name
      )
    );
}

export function receive(msg: IncomingMessage, send: Send): Promise<void> {
  // WhatsApp can deliver a message twice, so its ID decides whether this one is new.
  const { changes } = db
    .prepare("INSERT OR IGNORE INTO wa_messages (id, sender, name, body) VALUES (?, ?, ?, ?)")
    .run(msg.id, msg.sender, msg.name, msg.body);
  if (changes) enqueue(msg, send);
  return queue;
}

// Messages that were saved but not processed yet when the server stopped.
export const unfinishedMessages = () =>
  db
    .prepare("SELECT id, sender, name, body FROM wa_messages WHERE done = 0")
    .all() as unknown as IncomingMessage[];
