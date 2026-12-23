# Panduan Deployment LAWARGA (Neon + Vercel Backend + Vercel Frontend)

Panduan ini menjelaskan langkah demi langkah untuk men-deploy proyek **LAWARGA** menggunakan:

- **Database:** [Neon](https://neon.tech) (PostgreSQL serverless — sudah terhubung dan tabel `laporan` sudah diinisialisasi)
- **Backend API:** [Vercel](https://vercel.com) (Project 1 — Express 5 Serverless Function, Root Directory `backend`)
- **Frontend:** [Vercel](https://vercel.com) (Project 2 — Vite 8 multi-page, Root Directory `frontend`)

---

## 1. Pastikan Repo GitHub Sudah Terbaru & Aman

File [`.gitignore`](../.gitignore) mengecualikan `node_modules/`, `dist/`, `.env`, `.env.local`, `*.log`, `*.zip`, dan `.neon` sehingga rahasia lokal tidak ikut ter-push ke GitHub.

Cek cepat:

```powershell
git status
```

Pastikan `backend/.env`, `.env.local`, `node_modules/`, dan `frontend/dist/` tidak pernah ikut di-commit.

---

## 2. Database PostgreSQL di Neon

Tabel `laporan` dan 2 data awal sudah diinisialisasi pada branch `production` Neon lewat `npm run db:init`.

Jika suatu saat ingin menginisialisasi ulang atau membuat branch Neon baru (idempotent, tidak menduplikasi data):

```powershell
Set-Location backend
$env:DATABASE_URL="PASTE_CONNECTION_STRING_NEON_DI_SINI"
$env:DATABASE_SSL="true"
npm run db:init
Remove-Item Env:DATABASE_URL, Env:DATABASE_SSL
```

> Jangan menempelkan connection string Neon ke file repo yang di-track Git dan jangan menimpa `backend/.env` lokal jika masih dipakai untuk PostgreSQL lokal.

---

## 3. Deploy Backend (`Express 5`) ke Vercel

Backend sudah dilengkapi entrypoint serverless [`backend/api/index.js`](../backend/api/index.js) dan konfigurasi rewrite [`backend/vercel.json`](../backend/vercel.json) sehingga `/health` serta `/api/laporan` (termasuk `/:id` dan `?status=...`) otomatis ditangani oleh Express.

1. Buka [Vercel Dashboard](https://vercel.com/dashboard) → **Add New…** → **Project**.
2. Import repositori GitHub **`just-hir/LAWARGA-KOMWEB-UAS`**.
3. Atur konfigurasi project **Backend**:
   - **Project Name:** `lawarga-api` *(bebas)*
   - **Framework Preset:** `Other`
   - **Root Directory:** `backend` *(wajib!)*
   - **Build Command:** *(kosongkan)*
   - **Output Directory:** *(kosongkan)*
4. Tambahkan **Environment Variables**:
   - `NODE_ENV` = `production`
   - `DATABASE_SSL` = `true`
   - `DATABASE_URL` = *(salin connection string `DATABASE_URL` Neon dari Neon Console → Connect atau `.env.local`)*
   - `CORS_ORIGIN` = `http://localhost:5173` *(sementara; perbarui di Langkah 4 setelah URL frontend keluar)*
5. Klik **Deploy**.

### Verifikasi Backend
Setelah deployment **Ready**, salin URL produksi backend (contoh: `https://lawarga-api.vercel.app`), lalu buka di browser:
- `https://lawarga-api.vercel.app/health` → harus mengembalikan `{"status":"ok"}`
- `https://lawarga-api.vercel.app/api/laporan` → harus mengembalikan `{"data":[...]}` dengan data dari Neon

---

## 4. Deploy Frontend (`Vite 8`) ke Vercel & Sinkronkan CORS

1. Di [Vercel Dashboard](https://vercel.com/dashboard) → **Add New…** → **Project**.
2. Import repositori GitHub **`just-hir/LAWARGA-KOMWEB-UAS`** lagi (sebagai project terpisah).
3. Atur konfigurasi project **Frontend**:
   - **Project Name:** `lawarga-web` *(bebas)*
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(wajib!)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Tambahkan **Environment Variable**:
   - `VITE_API_URL` = `https://NAMA_BACKEND.vercel.app/api/laporan` *(tanpa `/` di akhir)*
5. Klik **Deploy**.
6. Setelah selesai, salin URL produksi frontend (contoh: `https://lawarga-web.vercel.app`).
7. **Kembali ke project Backend di Vercel** → **Settings** → **Environment Variables**:
   - Ubah `CORS_ORIGIN` menjadi URL frontend kamu (tanpa `/` di akhir):
     `https://lawarga-web.vercel.app`
   - Jika ingin tetap mengizinkan dev lokal juga, pisahkan dengan koma:
     `https://lawarga-web.vercel.app,http://localhost:5173`
   - Simpan, lalu buka tab **Deployments** → klik menu `...` pada deployment terakhir → **Redeploy** agar env baru langsung aktif.

> Jika suatu saat `VITE_API_URL` diubah di project Frontend, lakukan **Redeploy** agar Vite menanamkan URL baru ke hasil build `dist/`.

---

## 5. Checklist Verifikasi Akhir

### Verifikasi Live di Browser (URL Frontend Vercel)
- [ ] Buka halaman **Beranda** (`/`) → statistik (`Total`, `Diproses`, `Selesai`) dan 3 **Laporan Terbaru** tampil dari Neon.
- [ ] Buka halaman **Buat Laporan** (`/lapor.html`) → kirim laporan baru → muncul pesan sukses dan tautan ke Daftar Laporan.
- [ ] Buka halaman **Daftar Laporan** (`/laporan.html`) → laporan baru tampil di daftar.
- [ ] Uji **pencarian** (`#search-input`) dan **filter status** (`baru`, `diproses`, `selesai`).
- [ ] Klik tombol **Ubah ke ...** → status berubah (`baru` → `diproses` → `selesai` → `baru`).
- [ ] **Refresh halaman** (`F5`) → laporan baru dan perubahan status tetap tersimpan di Neon.
- [ ] Uji tombol **Hapus** → konfirmasi → laporan terhapus dan tetap hilang setelah refresh.
- [ ] Buka DevTools (`F12` → Console & Network) → tidak ada error CORS dan tidak ada data yang disimpan ke `localStorage`.

### Pengingat Pengumpulan UAS (ZIP)
- Saat membuat file **`2025071024_Fatih_Arsa_Bayanaka_UAS_INF207_Paket_A.zip`**, **JANGAN** masukkan:
  - `backend/.env` dan `.env.local`
  - `backend/node_modules/` dan `frontend/node_modules/`
  - `frontend/dist/`
- Pastikan `backend/.env.example` dan `frontend/.env.example` **ikut** disertakan sebagai contoh konfigurasi aman.
- Lengkapi kolom **Status Aktual** dan **Cuplikan Respons** di `docs/JAWABAN_INDIVIDU.md` berdasarkan hasil pengujianmu sendiri.
