# Panduan Deployment LAWARGA (Neon + Render + Vercel)

Panduan ini menjelaskan langkah demi langkah untuk men-deploy proyek **LAWARGA** dari komputer lokal hingga live di internet menggunakan layanan gratis:

- **Database:** [Neon](https://neon.tech) (PostgreSQL serverless)
- **Backend API:** [Render](https://render.com) (Node.js 24 + Express 5)
- **Frontend:** [Vercel](https://vercel.com) (Vite 8 multi-page)

---

## 1. Push Proyek ke GitHub dengan Aman

Pastikan file rahasia dan hasil build **tidak ikut ter-upload** ke GitHub. File [`.gitignore`](../.gitignore) di root `LAWARGA/` sudah mengecualikan `node_modules/`, `dist/`, `.env`, `.env.local`, `*.log`, dan `*.zip`.

Jalankan dari root folder `LAWARGA/`:

```powershell
git init
git status
```

Periksa output `git status`: pastikan **`backend/.env`**, **`node_modules/`**, dan **`frontend/dist/` TIDAK muncul** di daftar file yang akan di-commit.

Jika sudah aman:

```powershell
git add .
git commit -m "Siapkan proyek LAWARGA untuk deployment"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA_REPO.git
git push -u origin main
```

---

## 2. Buat Database PostgreSQL di Neon & Jalankan `db:init`

1. Login ke [Neon Console](https://console.neon.tech) dan klik **Create project**.
2. Pilih nama proyek (misalnya `lawarga-db`), versi PostgreSQL terbaru, dan region terdekat (misalnya **Singapore / ap-southeast-1**).
3. Setelah proyek dibuat, buka **Connect** → salin **Connection string** (`postgresql://...`).
4. Inisialisasi tabel `laporan` beserta data awal (idempotent, aman dijalankan ulang tanpa menduplikasi data) dari folder `LAWARGA/backend/`:

```powershell
Set-Location backend
$env:DATABASE_URL="PASTE_CONNECTION_STRING_NEON_DI_SINI"
$env:DATABASE_SSL="true"
npm run db:init
```

5. Pastikan muncul output:
   - `Tabel 'laporan' siap digunakan.`
   - `Data awal berhasil ditambahkan (2 baris).`
6. *(Opsional)* Hapus variable sementara dari sesi PowerShell:

```powershell
Remove-Item Env:DATABASE_URL, Env:DATABASE_SSL
```

> Catatan: Jangan menempelkan connection string Neon ke `backend/.env` lokal jika kamu ingin tetap memakai PostgreSQL lokal, dan jangan pernah meng-commit connection string ke GitHub.

---

## 3. Deploy Backend ke Render

Repositori sudah memiliki [`render.yaml`](../render.yaml) sehingga kamu bisa deploy lewat **Blueprint** maupun manual.

### Opsi A — Blueprint (Otomatis via `render.yaml`)
1. Login ke [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint**.
2. Hubungkan repositori GitHub `LAWARGA`.
3. Render akan membaca `render.yaml` (`rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /health`).
4. Isi environment variables yang diminta:
   - `DATABASE_URL` → connection string Neon dari Langkah 2
   - `CORS_ORIGIN` → isi sementara `http://localhost:5173` (nanti diperbarui setelah URL Vercel keluar)
5. Klik **Apply**.

### Opsi B — Web Service Manual
1. **New +** → **Web Service** → pilih repo GitHub `LAWARGA`.
2. Atur konfigurasi:
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
   - **Instance Type:** `Free`
3. Tambahkan **Environment Variables**:
   - `NODE_ENV` = `production`
   - `DATABASE_SSL` = `true`
   - `DATABASE_URL` = *(connection string Neon)*
   - `CORS_ORIGIN` = `http://localhost:5173` *(update di Langkah 4)*
4. Klik **Deploy Web Service**.

### Verifikasi Backend
Setelah status **Live**, salin URL Render (contoh: `https://lawarga-api.onrender.com`), lalu buka di browser:
- `https://lawarga-api.onrender.com/health` → harus mengembalikan `{"status":"ok"}`
- `https://lawarga-api.onrender.com/api/laporan` → harus mengembalikan `{"data":[...]}`

> **Catatan Free Tier Render:** Layanan gratis akan *sleep* setelah tidak aktif. Request pertama setelah *sleep* dapat membutuhkan waktu ±30–60 detik untuk bangun kembali.

---

## 4. Deploy Frontend ke Vercel & Sinkronkan CORS

1. Login ke [Vercel Dashboard](https://vercel.com/dashboard) → **Add New…** → **Project**.
2. Import repositori GitHub `LAWARGA`.
3. Atur konfigurasi:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(wajib!)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Tambahkan **Environment Variable**:
   - `VITE_API_URL` = `https://NAMA_APP_RENDER.onrender.com/api/laporan` *(tanpa slash di akhir)*
5. Klik **Deploy**.
6. Setelah selesai, salin URL produksi Vercel (contoh: `https://lawarga-app.vercel.app`).
7. **Kembali ke Render Dashboard** → layanan `lawarga-api` → **Environment**:
   - Ubah `CORS_ORIGIN` menjadi URL Vercel kamu, contoh:
     `https://lawarga-app.vercel.app` *(tanpa `/` di akhir)*
   - Jika ingin tetap mengizinkan dev lokal juga, pisahkan dengan koma:
     `https://lawarga-app.vercel.app,http://localhost:5173`
   - Klik **Save Changes** (Render akan otomatis redeploy).

> Jika suatu saat kamu mengubah `VITE_API_URL` di Vercel, lakukan **Redeploy** agar Vite menanamkan nilai baru ke hasil build `dist/`.

---

## 5. Checklist Verifikasi Akhir

### Verifikasi Live di Browser (URL Vercel)
- [ ] Buka halaman **Beranda** (`/`) → statistik (`Total`, `Diproses`, `Selesai`) dan 3 **Laporan Terbaru** tampil dari Neon.
- [ ] Buka halaman **Buat Laporan** (`/lapor.html`) → kirim laporan baru → muncul pesan sukses dan tautan ke Daftar Laporan.
- [ ] Buka halaman **Daftar Laporan** (`/laporan.html`) → laporan baru tampil di daftar.
- [ ] Uji **pencarian** (`#search-input`) dan **filter status** (`baru`, `diproses`, `selesai`).
- [ ] Klik tombol **Ubah ke ...** → status berubah (`baru` → `diproses` → `selesai` → `baru`).
- [ ] **Refresh halaman** (`F5`) → perubahan status dan laporan baru tetap tersimpan di database Neon.
- [ ] Uji tombol **Hapus** → konfirmasi → laporan hilang dan tetap hilang setelah refresh.
- [ ] Buka DevTools (`F12` → Console & Network) → tidak ada error CORS dan tidak ada data yang disimpan ke `localStorage`.

### Pengingat Pengumpulan UAS (ZIP)
- Saat membuat file **`2025071024_Fatih_Arsa_Bayanaka_UAS_INF207_Paket_A.zip`**, **JANGAN** masukkan:
  - `backend/.env` (berisi kredensial rahasia lokal)
  - `backend/node_modules/` dan `frontend/node_modules/`
  - `frontend/dist/`
- Pastikan `backend/.env.example` dan `frontend/.env.example` **ikut** disertakan sebagai contoh konfigurasi aman.
- Lengkapi kolom **Status Aktual** dan **Cuplikan Respons** di `docs/JAWABAN_INDIVIDU.md` berdasarkan hasil pengujianmu sendiri.
