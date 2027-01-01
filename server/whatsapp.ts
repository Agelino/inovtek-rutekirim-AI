import { mkdirSync } from "fs";
import path from "path";
import makeWASocket, {
  DisconnectReason,
  generateMessageIDV2,
  getContentType,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isLidUser,
  isPnUser,
  jidNormalizedUser,
  normalizeMessageContent,
  useSqliteAuthState,
  WAMessageStatus,
  WAMessageStubType,
  type WAMessage,
  type WASocket,
} from "baileys";
import qrcode from "qrcode-terminal";
import { Order } from "../src/types";
import { addLog, addProblem } from "./db";
import { enqueue, pauseChat, receive, unfinishedMessages, type IncomingMessage, type Send } from "./incoming";

// Anyone with this file can use the linked WhatsApp account. It is ignored by git.
const SESSION_PATH = process.env.WA_SESSION_PATH || "data/wa-session.db";
const UNREADABLE_TYPES = [
  "imageMessage",
  "videoMessage",
  "audioMessage",
  "documentMessage",
  "locationMessage",
  "contactMessage",
];
const STOPPED: Record<number, string> = {
  [DisconnectReason.loggedOut]: `Perangkat dikeluarkan dari WhatsApp. Hapus ${SESSION_PATH}, jalankan ulang server, lalu scan QR lagi.`,
  [DisconnectReason.forbidden]: "WhatsApp menolak akun ini, kemungkinan nomornya diblokir. Cek aplikasi WhatsApp di HP.",
  [DisconnectReason.connectionReplaced]: "Sesi ini dipakai proses lain. Pastikan hanya satu server yang berjalan.",
  [DisconnectReason.multideviceMismatch]: `Sesi tidak cocok. Hapus ${SESSION_PATH}, jalankan ulang server, lalu scan QR lagi.`,
};

// Short drops and late copies are normal, so a problem is only reported when it lasts this long.
const GRACE_MS = 60_000;

const silent = () => {};
const logger = {
  level: "silent",
  child: () => logger,
  trace: silent,
  debug: silent,
  info: silent,
  warn: silent,
  error: silent,
};

let sock: WASocket | null = null;
let connected = false;
export const sentFor = new Map<string, { name: string; targetId: string }>(); // every message this server sent, by ID

// WhatsApp may use a hidden ID (LID) for a chat. Prefer the phone number, so a customer stays one person.
function customerJid({ remoteJid, remoteJidAlt }: WAMessage["key"]): string | null {
  const jid = [remoteJid, remoteJidAlt].find((j) => isPnUser(j ?? undefined)) ?? remoteJid;
  return jid && (isPnUser(jid) || isLidUser(jid)) ? jidNormalizedUser(jid) : null;
}

// Returns null for anything that is not a private message from someone else.
export function readMessage(
  m: WAMessage
): (Omit<IncomingMessage, "body"> & { body: string | null; type: string }) | null {
  const { id, fromMe } = m.key;
  const sender = customerJid(m.key);
  if (fromMe || !id || !sender) return null;

  const content = normalizeMessageContent(m.message);
  const type = getContentType(content);
  const body =
    content?.conversation ||
    content?.extendedTextMessage?.text ||
    content?.imageMessage?.caption ||
    null;
  if (!type || (!body && !UNREADABLE_TYPES.includes(type))) return null; // reactions, receipts, and so on

  return { id: `${sender}:${id}`, sender, name: m.pushName || sender.split("@")[0], body, type };
}

async function sendText(jid: string, text: string, about: { name: string; targetId: string }): Promise<void> {
  if (!sock || !connected) throw new Error("WhatsApp belum tersambung. Cek terminal server.");
  const messageId = generateMessageIDV2(sock.user?.id);
  sentFor.set(messageId, about);
  await sock.sendMessage(jid, { text }, { messageId });
}

const sendBotReply: Send = ({ sender, name }, text) => sendText(sender, text, { name, targetId: name });

export async function sendWhatsApp(order: Order, text: string): Promise<void> {
  if (!order.waUser) throw new Error("Pesanan ini tidak berasal dari WhatsApp.");
  await sendText(order.waUser, text, { name: order.customer, targetId: order.id });
}

// Handles everything WhatsApp reports, and logs what an admin must know about.
export function listen(ev: Pick<WASocket["ev"], "on">, isLinked: () => boolean): void {
  let outage: NodeJS.Timeout | undefined;
  let outageLogged = false;
  let scanLogged = false;
  const unreadable = new Map<string, NodeJS.Timeout>();

  ev.on("connection.update", ({ connection, lastDisconnect, qr, reachoutTimeLock }) => {
    if (qr) {
      console.log("\nScan QR ini dari HP: WhatsApp > Perangkat tertaut > Tautkan perangkat");
      qrcode.generate(qr, { small: true });
      if (!scanLogged) addProblem("WhatsApp Belum Tertaut", "Scan QR di terminal server. Chat belum bisa masuk.");
      scanLogged = true;
    }
    if (reachoutTimeLock?.isActive) {
      const until = reachoutTimeLock.timeEnforcementEnds?.toLocaleString("id-ID") ?? "waktu yang belum diketahui";
      addProblem(
        "Akun WhatsApp Dibatasi",
        `WhatsApp membatasi pengiriman pesan sampai ${until}. Ini bisa menjadi tanda awal pemblokiran, kurangi pesan keluar.`
      );
    }
    if (connection === "open") {
      connected = true;
      clearTimeout(outage);
      outage = undefined;
      console.log(`WhatsApp tersambung: ${sock?.user?.id.split(/[:@]/)[0]}`);
      if (outageLogged || scanLogged) {
        addLog({
          action: "WhatsApp Tersambung",
          targetId: "WhatsApp",
          detail: "Chat masuk dan balasan kembali berjalan.",
          type: "ai",
        });
      }
      outageLogged = scanLogged = false;
    }
    if (connection === "close") {
      connected = false;
      const error = lastDisconnect?.error;
      const code = error && "output" in error ? error.output.statusCode : 0;
      const stopped =
        STOPPED[code] ?? (isLinked() ? null : "QR kedaluwarsa. Jalankan ulang server untuk QR baru.");
      if (stopped) {
        clearTimeout(outage);
        outageLogged = true;
        addProblem("WhatsApp Berhenti", stopped);
      } else if (!outage && !outageLogged) {
        outage = setTimeout(() => {
          outageLogged = true;
          addProblem(
            "WhatsApp Terputus",
            `Belum tersambung lagi setelah 1 menit, server terus mencoba. Cek internet. (kode ${code})`
          );
        }, GRACE_MS);
      }
    }
  });

  ev.on("messages.update", (updates) => {
    for (const { key, update } of updates) {
      const about = key.id ? sentFor.get(key.id) : undefined;
      if (about && update.status === WAMessageStatus.ERROR) {
        addProblem(
          "Balasan WhatsApp Ditolak",
          `${about.name} tidak menerima balasan, hubungi dari HP. (${update.messageStubParameters?.join(", ") || "tanpa kode"})`,
          about.targetId
        );
      }
    }
  });

  // Also carries messages that arrived while the server was off.
  ev.on("messages.upsert", ({ messages }) => {
    for (const m of messages) {
      const key = `${m.key.remoteJid}:${m.key.id}`;
      if (m.messageStubType === WAMessageStubType.CIPHERTEXT && !m.key.fromMe) {
        // WhatsApp usually sends a readable copy within seconds.
        if (unreadable.has(key)) continue;
        const name = m.pushName || "Pelanggan";
        unreadable.set(
          key,
          setTimeout(() => {
            unreadable.delete(key);
            addProblem("Pesan WhatsApp Tidak Terbaca", `Pesan dari ${name} gagal dibuka. Cek dan balas dari HP.`, name);
          }, GRACE_MS)
        );
        continue;
      }
      if (m.key.fromMe) {
        // Written by an admin on the phone, not by this server.
        const customer = customerJid(m.key);
        const written = getContentType(normalizeMessageContent(m.message));
        if (customer && written && written !== "reactionMessage" && !sentFor.has(m.key.id ?? "")) {
          pauseChat(customer, Number(m.messageTimestamp) * 1000 || Date.now());
        }
        continue;
      }
      clearTimeout(unreadable.get(key));
      unreadable.delete(key);

      const msg = readMessage(m);
      if (!msg) continue;
      const { type, body, ...rest } = msg;
      if (body) {
        void receive({ ...rest, body }, sendBotReply);
      } else {
        addProblem(
          "Pesan WhatsApp Non-teks",
          `${msg.name} mengirim "${type.replace("Message", "")}" yang tidak bisa dibaca sistem. Cek dan balas dari HP.`,
          msg.name,
          `log-${msg.id}`
        );
      }
    }
  });
}

export async function startWhatsApp(): Promise<void> {
  if (process.env.WHATSAPP_ENABLED !== "true") {
    console.log('WhatsApp nonaktif. Isi WHATSAPP_ENABLED="true" di .env untuk menyalakannya.');
    return;
  }
  mkdirSync(path.dirname(SESSION_PATH), { recursive: true });
  const { state, saveCreds } = await useSqliteAuthState({
    dbPath: SESSION_PATH,
    driver: "node:sqlite",
  });
  sock = makeWASocket({
    auth: state,
    logger,
    autoConnect: false, // Baileys then reconnects by itself
    markOnlineOnConnect: false, // keeps notifications on the phone
    syncFullHistory: false,
    shouldSyncHistoryMessage: () => false, // old chats are none of our business
    shouldIgnoreJid: (jid) =>
      Boolean(isJidGroup(jid) || isJidBroadcast(jid) || isJidNewsletter(jid)),
  });

  sock.ev.on("creds.update", saveCreds);

  listen(sock.ev, () => Boolean(state.creds.me));

  const unfinished = unfinishedMessages();
  sock.ev.on("connection.update", ({ connection }) => {
    if (connection === "open") unfinished.splice(0).forEach((msg) => enqueue(msg, sendBotReply));
  });

  await sock.connect();
}
