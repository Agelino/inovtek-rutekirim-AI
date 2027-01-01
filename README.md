<div align="center">

# 🚚 RuteKirim

**AI agent dan dashboard gudang yang mengubah chat pelanggan menjadi pesanan siap kirim.**

AI membaca chat, database mengecek stok, admin memegang keputusan akhir.

![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

![Node.js](https://img.shields.io/badge/Node.js-22.13+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Z.ai](https://img.shields.io/badge/AI-Z.ai_GLM-10B981?style=flat-square)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=flat-square&logo=whatsapp&logoColor=white)

[Fitur](#fitur) · [Cara kerja](#cara-kerja) · [Mulai cepat](#mulai-cepat) · [Konfigurasi](#konfigurasi) · [Struktur](#struktur-proyek)

<img src="docs/dashboard.png" alt="Halaman Ringkasan RuteKirim: kartu jumlah pesanan, grafik aktivitas, status pesanan, dan daftar pesanan terbaru" width="900">

<sub>Halaman Ringkasan dengan data contoh.</sub>

</div>

## Fitur

| | |
|---|---|
| **Pesan lewat WhatsApp** | Bot menyapa, menanyakan data yang kurang, lalu meminta pelanggan membalas IYA sebelum pesanan masuk ke admin. |
| **Ekstraksi chat dengan AI** | Nama, barang, jumlah, tujuan, dan tenggat diambil dari chat bebas, termasuk chat yang ditempel di menu AI Assistant. |
| **Stok dari database, bukan dari AI** | AI hanya membaca chat. Ketersediaan barang selalu dihitung dari stok gudang yang tercatat. |
| **Persetujuan admin** | Admin menyetujui, menolak, atau meminta klarifikasi. Untuk pesanan WhatsApp, balasannya langsung terkirim ke pelanggan. |
| **Inventori dan pengiriman** | Tambah stok, pilih kurir, dan pantau status pengiriman di satu tempat. |
| **Riwayat aktivitas** | Semua kejadian tercatat, dengan filter **Masalah** untuk hal yang perlu ditangani. |

## Cara kerja

Alur pesanan yang masuk lewat WhatsApp:

```mermaid
flowchart LR
    A[Chat pelanggan] --> B[AI membaca pesanan]
    B --> C[Cek stok di database]
    C --> D{Data lengkap?}
    D -- Belum --> E[Tanya pelanggan]
    E --> A
    D -- Lengkap --> F[Pelanggan balas IYA]
    F --> G{Keputusan admin}
    G -- Setuju --> H[Jadwal pengiriman]
    G -- Klarifikasi --> E
    G -- Tolak --> I[Pelanggan diberi tahu]
```

Jika AI gagal membaca pesan, pesan aslinya tetap masuk ke menu **Pesanan** untuk dibaca admin.

## Mulai cepat

Butuh [Node.js](https://nodejs.org) 22.13 atau lebih baru.

```bash
git clone https://github.com/Agelino/inovtek-rutekirim-AI.git
cd inovtek-rutekirim-AI
npm install
cp .env.example .env
npm run dev
```

Buka <http://localhost:3000>. Database dan data contoh dibuat otomatis saat pertama kali dijalankan.

Dashboard bisa langsung dicoba tanpa API key. Untuk memakai AI, isi `ZAI_API_KEY` di `.env`, lalu jalankan ulang server.

### Menyambungkan WhatsApp

Isi `WHATSAPP_ENABLED="true"` di `.env`, jalankan ulang server, lalu scan kode QR yang muncul di terminal. Langkah lengkapnya ada di [docs/whatsapp-setup.md](docs/whatsapp-setup.md).

> [!WARNING]
> Baileys bukan produk resmi WhatsApp dan melanggar ketentuannya, jadi nomor bisa diblokir. Pakai nomor khusus, jangan nomor pribadi.

## Konfigurasi

| Variabel | Bawaan | Kegunaan |
|---|---|---|
| `ZAI_API_KEY` | kosong | API key [Z.ai](https://z.ai/manage-apikey/apikey-list) untuk membaca chat (model berbayar) |
| `WHATSAPP_ENABLED` | kosong | `true` untuk menyambungkan WhatsApp |
| `STORE_NAME` | `RuteKirim` | Nama toko di salam bot |
| `PORT` | `3000` | Port server |
| `HOST` | `127.0.0.1` | Alamat server |
| `DB_PATH` | `data/rutekirim.db` | Lokasi database |

> [!IMPORTANT]
> Dashboard belum punya login dan menyimpan data pelanggan. Jangan ubah `HOST` agar bisa diakses dari luar sebelum ada login. Isi chat yang dibaca AI dikirim ke Z.ai.

## Perintah

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Menjalankan server dan dashboard |
| `npm test` | Menguji alur percakapan WhatsApp |
| `npm run lint` | Memeriksa tipe TypeScript |
| `npm run build` | Membuat versi production di `dist/` |

## Struktur proyek

```text
├── server.ts            # Server Express dan API
├── server/
│   ├── whatsapp.ts      # Koneksi WhatsApp
│   ├── incoming.ts      # Alur percakapan dan pembuatan pesanan
│   ├── chatbot.ts       # Kalimat balasan bot
│   ├── extract.ts       # Ekstraksi AI dan pengecekan stok
│   └── db.ts            # Penyimpanan SQLite
├── src/
│   ├── components/      # Halaman dashboard
│   ├── data/            # Data contoh
│   └── useServerData.ts # Sinkronisasi dashboard dengan server
└── docs/                # Panduan WhatsApp
```
