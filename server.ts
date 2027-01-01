import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { addLog, addProblem, COLLECTIONS, getVersion, list, saveRecords } from "./server/db";
import { extractOrder } from "./server/extract";
import { sendWhatsApp, startWhatsApp } from "./server/whatsapp";
import { InventoryItem, RecordChange, SopRule } from "./src/types";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
// The dashboard has no login and holds customer data, so it stays on this computer by default.
const HOST = process.env.HOST || "127.0.0.1";

async function createServer() {
  // Only records the crash; Node still stops the server as usual.
  process.on("uncaughtExceptionMonitor", (err) => addProblem("Server Berhenti Mendadak", String(err), "Server"));

  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "rutekirim-api" });
  });

  app.get("/api/state", (_req, res) => {
    res.json({
      version: getVersion(),
      data: Object.fromEntries(COLLECTIONS.map((name) => [name, list(name)])),
    });
  });

  app.post("/api/records", (req, res) => {
    const changes = req.body as RecordChange[];
    const valid =
      Array.isArray(changes) &&
      changes.every(
        (c) => COLLECTIONS.includes(c?.collection) && typeof c.record?.id === "string"
      );
    if (!valid) return res.status(400).json({ error: "Format data tidak valid." });
    saveRecords(changes);
    return res.json({ ok: true });
  });

  app.post("/api/orders/:id/reply", async (req, res) => {
    const order = list("orders").find((o) => o.id === req.params.id);
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!order?.waUser) {
      return res.status(404).json({ error: "Pesanan WhatsApp tidak ditemukan." });
    }
    if (!text || text.length > 4096) {
      return res.status(400).json({ error: "Isi pesan harus 1 sampai 4096 karakter." });
    }
    try {
      await sendWhatsApp(order, text);
      addLog({
        action: "Balasan WhatsApp Dikirim",
        targetId: order.id,
        detail: `Ke ${order.customer}: "${text}"`,
        type: "ai",
      });
      return res.json({ ok: true });
    } catch (err) {
      const error = err instanceof Error ? err.message : "Gagal mengirim WhatsApp.";
      addProblem("Balasan WhatsApp Gagal", `${order.customer} belum menerima balasan. ${error}`, order.id);
      return res.status(502).json({ error });
    }
  });

  app.post("/api/extract-order", async (req, res) => {
    const { rawChat, inventory, sops } = req.body as {
      rawChat?: string;
      inventory?: InventoryItem[];
      sops?: SopRule[];
    };

    if (!rawChat || typeof rawChat !== "string" || !rawChat.trim()) {
      return res.status(400).json({
        error: "Pesan chat pesanan tidak boleh kosong.",
      });
    }

    try {
      const extraction = await extractOrder(
        rawChat,
        Array.isArray(inventory) ? inventory : [],
        Array.isArray(sops) ? sops : []
      );
      return res.json({ extraction });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Gagal memproses ekstraksi AI.";
      addProblem("Ekstraksi AI Gagal", message, "AI Assistant");
      return res.status(500).json({
        error: `Ekstraksi AI gagal: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`RuteKirim server running at http://localhost:${PORT}`);
  });
  startWhatsApp().catch((err) => addProblem("WhatsApp Gagal Dijalankan", String(err)));
}

createServer();
