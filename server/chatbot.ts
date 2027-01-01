import { ExtractionResult, InventoryItem } from "../src/types";

// Everything the bot says to customers. Fixed texts and database stock only, never text written by the model.

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/(\p{L})\1+/gu, "$1") // "iyaaa" -> "iya", "nggak" -> "ngak"
    .split(/\s+/)
    .filter(Boolean);

const YES = ["y", "ya", "iya", "iy", "yes", "yup", "ok", "oke", "okay", "okey", "sip", "siap", "fix", "betul", "benar", "setuju", "deal", "lanjut", "gas", "jadi", "pesan"];
const NO = ["ga", "gak", "nga", "ngak", "enga", "engak", "tidak", "tdk", "belum", "bukan", "salah", "no"];
const CANCEL = ["batal", "batalkan", "cancel"];
const HELLO = ["halo", "hai", "hi", "hei", "p", "asalamualaikum", "selamat", "pagi", "siang", "sore", "malam", "permisi", "tes"];
const THANKS = ["makasih", "terima", "kasih", "thanks", "thx", "mantap", "baik", "sama"];
const FILLER = ["kak", "kakak", "min", "admin", "mas", "mbak", "pak", "bu", "bang", "bos", "gan", "sis", "dong", "deh", "aja", "saja", "ya", "sudah", "udah", "dulu", "itu", "makasih", "terima", "kasih"];

// True only when the whole message says nothing else, so "iya tapi ganti 10 pak" is not a yes.
const saysOnly = (text: string, meaning: string[], alsoAllowed: string[] = []) => {
  const said = words(text);
  return (
    said.some((w) => meaning.includes(w)) &&
    said.every((w) => meaning.includes(w) || alsoAllowed.includes(w) || FILLER.includes(w))
  );
};

export const isYes = (text: string) => saysOnly(text, YES);
export const isNo = (text: string) => saysOnly(text, NO);
export const isCancel = (text: string) =>
  saysOnly(text, CANCEL, ["pesan", "pesanan", "saya"]) ||
  (words(text).includes("jadi") && saysOnly(text, NO, ["jadi", "pesan"]));
export const isClosing = (text: string) => saysOnly(text, [...YES, ...THANKS]);
// Only for a message that added nothing to the order.
export const isOffTopic = (text: string) =>
  !saysOnly(text, HELLO) && !isClosing(text) && !asksPrice(text) && !/\b(sto[ck]k?|barang|jual|produk|katalog|daftar|pesan|order|beli)/i.test(text);
export const asksPrice = (text: string) => /\b(harga|hrg|ongkir|bayar|diskon|promo)/i.test(text);
export const wantsAdmin = (text: string) => words(text).join(" ") === "admin";

export const greeting = () =>
  `Assalamualaikum, selamat datang di *${process.env.STORE_NAME || "RuteKirim"}* 🙏\n\n`;

// Details copied from the chat are repeated to the customer, so keep them to one short line.
const quote = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 120);

export const priceNote = () =>
  "Untuk harga dan pembayaran, admin yang akan menginformasikannya. Ketik *ADMIN* kalau ingin bertanya sekarang.\n\n";

const availableItems = (inventory: InventoryItem[]) =>
  `Barang yang tersedia: ${inventory
    .filter((i) => i.stock - i.reserved > 0)
    .map((i) => i.name)
    .join(", ")}.`;

// Also the answer to anything that is not about an order.
const ONLY_ORDERS = "Maaf Kak, di sini kami hanya melayani pemesanan barang.";
export const offTopicNote = () => `${ONLY_ORDERS} Kita lanjutkan pesanannya ya.\n\n`;

export const askWhatToOrder = (inventory: InventoryItem[], offTopic: boolean) =>
  `${
    offTopic ? ONLY_ORDERS : "Apakah Kakak ingin pesan barang?"
  } Silakan tulis nama barang, jumlah, alamat, dan waktu kirimnya.

${availableItems(inventory)}

Contoh: tepung terigu 12 pak, kirim ke Jl. Tebet Raya 10 besok jam 9 pagi.
Ketik *ADMIN* untuk hal lain.`;

const QUESTIONS: Record<string, string> = {
  jumlah: "jumlah barang",
  tujuan: "alamat tujuan",
  tenggat: "waktu pengiriman",
};

// What to ask before the order can be summarised, or null when nothing is missing.
export function askMissing(order: ExtractionResult, inventory: InventoryItem[]): string | null {
  const unknown = order.items.filter((i) => !i.matchedItemId);
  if (!unknown.length && !order.missingFields.length) return null;

  const parts: string[] = [];
  const known = order.items.filter((i) => i.matchedItemId);
  if (known.length) {
    const needsQuantity = order.missingFields.includes("jumlah");
    parts.push(
      `Baik Kak, ini yang kami catat:\n${known
        .map((i) => {
          const stock = i.dbStockAvailable > 0 ? "tersedia" : "sedang habis";
          return needsQuantity
            ? `• ${i.matchedName} (${stock}, dihitung per ${i.unit})`
            : `• ${i.quantity} ${i.unit} ${i.matchedName} (${stock})`;
        })
        .join("\n")}`
    );
  }
  if (unknown.length) {
    const names = unknown.map((i) => `"${quote(i.requestedName || "barang itu")}"`).join(", ");
    parts.push(`Maaf, ${names} belum ada di daftar kami. Mau diganti apa?\n${availableItems(inventory)}`);
  }
  if (order.missingFields.length) {
    parts.push(`Mohon info:\n${order.missingFields.map((f) => `• ${QUESTIONS[f] ?? f}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

export function askToConfirm(order: ExtractionResult): string {
  const short = order.items.filter((i) => !i.stockSufficient).map((i) => i.matchedName);
  return `Ini ringkasan pesanan Kakak:

Nama: ${quote(order.customerName)}
${order.items.map((i) => `• ${i.quantity} ${i.unit} ${i.matchedName}`).join("\n")}
Kirim ke: ${quote(order.destination)}
Waktu: ${quote(order.deadline)}
${short.length ? `\nStok ${short.join(", ")} belum cukup, jadi admin akan memastikannya dulu.\n` : ""}
Balas *IYA* untuk pesan, atau tulis bagian yang mau diubah.`;
}

export const askWhatToChange = () =>
  "Baik Kak, bagian mana yang mau diubah? Tulis saja perubahannya, atau ketik *BATAL* untuk membatalkan.";
export const orderReceived = (ids: string[]) =>
  `Terima kasih Kak, pesanan ${ids.join(", ")} sudah kami terima. Admin akan mengeceknya dan mengirim konfirmasi di sini.`;
export const orderDropped = () =>
  "Baik Kak, pesanannya tidak kami lanjutkan. Silakan chat lagi kapan saja kalau ingin pesan.";
export const passedToAdmin = () => "Baik Kak, sudah kami teruskan ke admin. Mohon tunggu balasannya di sini.";
export const systemBusy = () =>
  "Maaf Kak, sistem kami sedang sibuk. Pesan Kakak sudah kami teruskan ke admin, mohon tunggu balasannya di sini.";
