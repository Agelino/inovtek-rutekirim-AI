# Menyambungkan WhatsApp (gratis, scan QR)

RuteKirim tersambung sebagai **perangkat tertaut**, sama seperti WhatsApp Web, memakai library [Baileys](https://github.com/WhiskeySockets/Baileys). Tidak perlu kartu, akun Meta, atau ngrok. Akun WhatsApp di HP tetap ada dan tetap bisa dipakai.

> **Risiko:** Baileys bukan produk resmi WhatsApp dan melanggar ketentuannya, jadi nomor bisa diblokir kapan saja. Pakai nomor khusus RuteKirim, jangan nomor pribadi. Jangan kirim pesan massal.

## Langkah

1. Di `.env`, pastikan ada baris ini:

   ```
   WHATSAPP_ENABLED="true"
   ```

2. Hentikan server yang sedang jalan (Ctrl+C), lalu:

   ```
   npm run dev
   ```

   Berhasil jika: kode QR muncul di terminal. Jika QR terpotong, perbesar jendela terminal.

3. Di HP dengan nomor khusus RuteKirim, buka **WhatsApp > Perangkat tertaut > Tautkan perangkat**, lalu scan QR itu.

   Berhasil jika: terminal menampilkan `WhatsApp tersambung: 62...`. Scan cukup sekali; setelah restart, server tersambung sendiri.

4. Dari **nomor lain**, kirim `halo` ke nomor RuteKirim, lalu ikuti percakapannya sampai bot meminta Anda membalas **IYA**.

   Berhasil jika: setelah Anda membalas `iya`, pesanan `#WA-...` muncul di menu **Pesanan**.

5. Setujui pesanan itu di dashboard.

   Berhasil jika: konfirmasi jadwal masuk ke nomor pengirim.

## Alur percakapan

| Tahap | Pelanggan | Balasan otomatis |
|---|---|---|
| 1. Sapaan | `halo` | salam, ajakan pesan, dan daftar barang yang tersedia |
| 2. Pesanan | `mau beli terigu` | stok tersedia atau habis, lalu tanya jumlah, alamat, dan waktu kirim yang belum ada |
| 3. Ringkasan | data sudah lengkap | ringkasan dan "Balas IYA untuk pesan" |
| 4. Konfirmasi | `iya`, `ok`, atau `fix` | nomor pesanan; baru di sini pesanan masuk ke admin |

- Pelanggan bisa mengubah pesanan sebelum membalas IYA, atau mengetik `BATAL`.
- Obrolan di luar pemesanan selalu diarahkan kembali ke pemesanan. Pelanggan bisa mengetik `ADMIN` untuk bicara dengan orang; masalah ini muncul di **Riwayat Aktivitas > Masalah**.
- Kalau Anda membalas pelanggan dari HP, bot berhenti 1 jam di chat itu.
- Percakapan yang ditinggal lebih dari 12 jam dimulai dari awal.
- Nama toko di salam diatur lewat `STORE_NAME` di `.env`. Kalimat bot ada di `server/chatbot.ts`.

## Jika bermasalah

- **QR kedaluwarsa:** jalankan ulang server untuk QR baru.
- **`Perangkat dikeluarkan dari WhatsApp`:** matikan server, hapus `data/wa-session.db` beserta file `-wal` dan `-shm`-nya, jalankan lagi, lalu scan ulang.
- **`Sesi ini dipakai proses lain`:** ada dua server yang jalan. Matikan salah satunya.
- **Pesan tidak menjadi pesanan:** cek **Riwayat Aktivitas**. Pesan di grup, pesan yang Anda kirim sendiri, foto tanpa teks, dan voice note tidak diproses menjadi pesanan.

## Catatan

- **Jaga `data/wa-session.db` seperti kata sandi.** Siapa pun yang memegang file ini bisa membaca dan mengirim pesan dari nomor tersebut. File ini tidak ikut ke GitHub. Untuk mencabut aksesnya, keluarkan perangkat dari menu **Perangkat tertaut** di HP.
- Semua chat pribadi yang masuk ke nomor ini dikirim ke Z.ai untuk dibaca AI.
- Bot membalas paling banyak 30 kali per jam untuk satu pelanggan. Semua kalimatnya template tetap; AI hanya membaca isi chat.
- Pesan yang masuk saat server mati diproses setelah server menyala lagi.
- Buka WhatsApp di HP setidaknya sekali dalam 14 hari, dan jangan biarkan server mati lebih dari 30 hari. Jika tidak, perangkat tertaut dikeluarkan dan perlu scan ulang.
- Untuk mengulang dari data contoh, matikan server lalu hapus `data/rutekirim.db`.
- Dashboard belum punya login, jadi hanya bisa dibuka dari komputer ini.
- Butuh Node.js 22.13 atau lebih baru.
