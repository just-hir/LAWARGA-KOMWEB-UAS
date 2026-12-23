# Jawaban Individu — UAS INF207 Komputasi Berbasis Web (Paket A)

## Identitas Mahasiswa

- **Nama:** Fatih Arsa Bayanaka
- **NIM:** 2025071024
- **Digit Terakhir NIM:** 4
- **Variasi Uji Individu:** Rentang 0–4 — `POST /api/laporan` dengan input kosong mengembalikan HTTP `400` (`VALIDATION_ERROR`)
- **Proyek:** LAWARGA (Laporan Warga)

---

## 1. Alur Data `Browser → API → PostgreSQL`

Aplikasi LAWARGA memisahkan tanggung jawab menjadi tiga lapisan:

1. **Browser (Frontend — `frontend/`)**:
   - Pengguna berinteraksi melalui tiga halaman statis yang di-bundle oleh Vite (`index.html`, `lapor.html`, `laporan.html`) dan skrip `src/main.js`.
   - `main.js` tidak lagi menggunakan `localStorage` atau data dummy. Seluruh operasi data dikirim melalui `fetch()` (`async/await`) ke endpoint `http://localhost:3000/api/laporan`.
   - Selama permintaan berlangsung, UI menampilkan *loading state*. Jika berhasil, `renderList()` / `renderPreview()` membangun elemen DOM menggunakan `document.createElement()` dan `textContent` (tanpa `innerHTML`) agar aman dari XSS. Jika gagal, pesan error ditampilkan dengan jelas.
2. **API Server (Backend — `backend/src/app.js`)**:
   - Dibangun dengan Express 5, mengaktifkan middleware `cors()` (mengizinkan akses lintas *origin* dari dev server frontend) dan `express.json()` (mem-parsing body JSON).
   - Setiap request masuk divalidasi terlebih dahulu memakai helper di `backend/src/validators.js` (`parsePositiveId`, `validateCreate`, `validateStatus`).
   - Jika input valid, route handler menjalankan query SQL berparameter ke PostgreSQL melalui objek `db` (`pg`).
   - Hasil query dikembalikan sebagai respons JSON konsisten `{ "data": ... }` untuk sukses, atau `{ "error": { "code", "message", "fields" } }` untuk gagal.
3. **Database (PostgreSQL 18 — tabel `laporan`)**:
   - Menyimpan data secara persisten dengan skema:
     - `id SERIAL PRIMARY KEY`
     - `judul VARCHAR(120) NOT NULL`
     - `lokasi VARCHAR(80) NOT NULL`
     - `status VARCHAR(20) NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'diproses', 'selesai'))`
     - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - Constraint `CHECK` di level database menjadi lapisan pengaman terakhir agar nilai `status` selalu konsisten dengan API dan frontend.

**Contoh siklus aksi (tambah laporan):**
Pengguna mengisi `#judul` dan `#lokasi` di `lapor.html` → `createItem()` mengirim `POST /api/laporan` ber-body JSON → `validateCreate()` memeriksa tipe & panjang teks → `INSERT INTO laporan (judul, lokasi) VALUES ($1, $2) RETURNING *` dijalankan → PostgreSQL menyimpan baris baru dengan `status = 'baru'` dan mengembalikannya → API membalas `201 Created` → frontend me-reset form dan menampilkan pesan sukses beserta tautan ke `/laporan.html`.

---

## 2. Makna Kode Status HTTP `201`, `400`, dan `404`

| Kode Status | Nama | Makna & Penerapan pada LAWARGA |
| :--- | :--- | :--- |
| **201** | `Created` | Permintaan berhasil dan **resource baru telah dibuat** di server/database. Digunakan oleh `POST /api/laporan` saat input `judul` dan `lokasi` valid dan berhasil di-`INSERT` ke tabel `laporan` (mengembalikan `{ "data": { id, judul, lokasi, status, created_at } }`). |
| **400** | `Bad Request` | Permintaan **tidak valid dari sisi klien** (kesalahan validasi input atau format data). Digunakan saat: `judul`/`lokasi` kosong atau melebihi batas karakter, `status` di luar `baru|diproses|selesai`, parameter `:id` bukan bilangan bulat positif, atau body JSON rusak (`VALIDATION_ERROR`). |
| **404** | `Not Found` | Format permintaan sudah benar, tetapi **resource yang diminta tidak ditemukan** di database. Digunakan oleh `GET`, `PATCH`, dan `DELETE /api/laporan/:id` ketika ID valid secara format (misalnya `9999`), tetapi tidak ada baris yang cocok di tabel `laporan` (`NOT_FOUND`). |

---

## 3. Manfaat *Parameterized Query* (`$1, $2`)

Pada `backend/src/app.js`, semua query dinamis menggunakan placeholder PostgreSQL `$1, $2`, misalnya:

```js
await db.query(
  "INSERT INTO laporan (judul, lokasi) VALUES ($1, $2) RETURNING *",
  [judul, lokasi]
);

await db.query(
  "UPDATE laporan SET status = $1 WHERE id = $2 RETURNING *",
  [status, id]
);
```

Manfaat utamanya:
1. **Mencegah SQL Injection**: PostgreSQL memisahkan struktur perintah SQL (kode) dari nilai input pengguna (data). Input seperti `' OR '1'='1` atau `'; DROP TABLE laporan; --` diperlakukan murni sebagai teks literal, bukan bagian dari sintaks SQL.
2. **Penanganan Tipe Data & Escaping Otomatis**: Driver `pg` mengelola *escaping* karakter khusus (tanda kutip, backslash, Unicode) dan konversi tipe secara aman tanpa rawan kesalahan string concatenation.
3. **Keterbacaan dan Pemeliharaan**: Query SQL lebih ringkas, jelas, dan mudah diaudit saat debugging.
4. **Potensi Optimasi Plan Query**: Server database dapat memanfaatkan kembali struktur query yang sama pada *prepared statement*.

---

## 4. Masalah Debugging Nyata & Perbaikannya

Selama penyiapan dan integrasi proyek, ditemukan tiga masalah nyata berikut:

1. **Karakter `#` pada password PostgreSQL di `backend/.env`**
   - **Gejala:** Koneksi PostgreSQL gagal / URL koneksi terpotong karena karakter `#` di dalam URI (`DATABASE_URL`) ditafsirkan sebagai awal *fragment* URL (dan pada file `.env` dapat disalahartikan sebagai awal komentar).
   - **Perbaikan:** Melakukan *URL-encoding* pada karakter `#` di password menjadi `%23` pada nilai `DATABASE_URL` di `backend/.env` tanpa mempublikasikan file `.env` ke arsip pengumpulan.

2. **Database `lawarga` belum dibuat di PostgreSQL 18**
   - **Gejala:** Saat backend mencoba terhubung atau menjalankan skema, muncul error bahwa database `lawarga` tidak ditemukan (`database "lawarga" does not exist`).
   - **Perbaikan:** Membuat database `lawarga` terlebih dahulu di PostgreSQL 18, kemudian menjalankan `backend/schema.sql` untuk membuat tabel `laporan` beserta data awal (seed).

3. **Karakter BOM (`\uFEFF`) dari Windows PowerShell 5.1 pada `backend/schema.sql`**
   - **Gejala:** Saat `schema.sql` dieksekusi di `psql`, muncul *syntax error* di awal file dekat `CREATE TABLE` karena ada byte *Byte Order Mark* UTF-8 (`\uFEFF`) tersembunyi di karakter pertama file yang ditulis oleh PowerShell 5.1.
   - **Perbaikan:** Menyimpan ulang `backend/schema.sql` dengan encoding **UTF-8 tanpa BOM** sehingga dapat dijalankan bersih di `psql` tanpa error sintaks.

---

## 5. Catatan Kesiapan Deployment

Sebelum aplikasi LAWARGA dideploy ke lingkungan produksi:

- **Konfigurasi URL API berbasis Environment Variable:** Saat ini `frontend/src/main.js` memakai `http://localhost:3000/api/laporan` untuk pengembangan lokal. Untuk produksi, nilai ini sebaiknya diambil dari environment variable Vite (misalnya `import.meta.env.VITE_API_URL`) agar dapat diarahkan ke domain backend produksi tanpa mengubah kode sumber.
- **Pembatasan CORS:** Di `backend/src/app.js`, `app.use(cors())` masih mengizinkan semua origin untuk kemudahan pengujian lokal. Di produksi, batasi opsi `origin` hanya ke domain frontend resmi.
- **Keamanan Secret & Berkas:** Jangan menyertakan `backend/.env`, `node_modules/`, maupun `frontend/dist/` ke repositori Git atau arsip ZIP. Gunakan `.env.example` sebagai templat dan atur secret melalui dashboard platform hosting.
- **Koneksi Database & SSL:** Gunakan koneksi PostgreSQL terkelola dengan SSL diaktifkan, jalankan migrasi skema (`schema.sql`) sekali secara terkontrol, dan hindari mencetak stack trace internal ke respons klien.
- **Multi-Page Build Frontend:** `frontend/vite.config.js` sudah mengonfigurasi `rollupOptions.input` untuk `index.html`, `lapor.html`, dan `laporan.html`, sehingga `npm run build` menghasilkan ketiga halaman statis siap sajikan di `frontend/dist/`.

---

## 6. Hasil Uji Aktual `backend/requests.http`

Sesuai digit terakhir NIM **4** (rentang **0–4**), variasi uji wajib berfokus pada **`POST /api/laporan` dengan input kosong** yang harus mengembalikan HTTP **`400`** (`VALIDATION_ERROR`).

| No | Request | Status Diharapkan | Status Aktual | Cuplikan Respons / Catatan |
| :-: | :--- | :-: | :-: | :--- |
| 1 | `GET /api/laporan` | `200` | `[Isi]` | `[Tempel cuplikan singkat { "data": [...] }]` |
| 2 | `GET /api/laporan?status=baru` | `200` | `[Isi]` | `[Tempel cuplikan singkat hasil filter]` |
| 3 | `POST /api/laporan` (valid) | `201` | `[Isi]` | `[Catat id baru yang terbentuk]` |
| 4 | **`POST /api/laporan` (input kosong — variasi wajib digit NIM 4)** | **`400`** | `[Isi]` | `[Catat error.code: VALIDATION_ERROR, fields: ["judul", "lokasi"]]` |
| 5 | `PATCH /api/laporan/1` (status `"diproses"`) | `200` | `[Isi]` | `[Catat status berubah ke "diproses"]` |
| 6 | `PATCH /api/laporan/1` (status `"tidak-valid"`) | `400` | `[Isi]` | `[Catat error.code: VALIDATION_ERROR]` |
| 7 | `PATCH /api/laporan/9999` (ID tidak ada) | `404` | `[Isi]` | `[Catat error.code: NOT_FOUND]` |

*(Tambahkan tangkapan layar atau keterangan singkat bila diminta oleh pengampu.)*

---

## 7. Pengerjaan Mandiri vs Penggunaan AI & Cara Verifikasi

### Pengerjaan Mandiri
- `[Sesuaikan dengan proses belajarmu]` Perancangan tema antarmuka LAWARGA (kuning `#facc15`, putih `#ffffff`, hitam `#111111`) dan struktur tiga halaman (`index.html`, `lapor.html`, `laporan.html`).
- Penyiapan lingkungan lokal (PostgreSQL 18, database `lawarga`, kredensial `backend/.env`), penanganan masalah encoding `%23` dan BOM UTF-8, serta pelaksanaan pengujian manual melalui `backend/requests.http` dan browser.
- Pengisian identitas, hasil uji aktual, dan peninjauan akhir arsip pengumpulan.

### Bantuan AI yang Digunakan
- Membantu merapikan integrasi `fetch` (`async/await`) pada `frontend/src/main.js` agar bebas dari `localStorage` dan `innerHTML`, menerapkan *event delegation*, serta menyinkronkan nilai status (`baru`, `diproses`, `selesai`) dengan API backend.
- Membantu menyederhanakan form `lapor.html`, memperbaiki opsi filter `laporan.html`, menambahkan styling feedback/loading/error di `styles.css`, dan mengonfigurasi multi-page build pada `frontend/vite.config.js`.
- Membantu menyusun kerangka awal `docs/JAWABAN_INDIVIDU.md` agar sesuai dengan poin evaluasi.

### Cara Verifikasi
1. Menjalankan `npm test` di folder `backend/` dan memastikan seluruh unit/integration test lulus.
2. Menjalankan `npm run build` di folder `frontend/` dan memastikan folder `frontend/dist/` terbentuk dengan `index.html`, `lapor.html`, dan `laporan.html` tanpa error.
3. Menguji manual seluruh alur CRUD di browser (`lapor.html` → `POST`, `laporan.html` → `GET`, filter, search, `PATCH` status, `DELETE`, serta `index.html` → statistik dan preview 3 terbaru) dengan backend dan PostgreSQL aktif.
4. Menguji skenario server mati untuk memastikan pesan error jaringan tampil di UI dan bukan layar kosong atau crash.
5. Memeriksa kode `frontend/src/main.js` untuk memastikan tidak ada `localStorage`, tidak ada data dummy `dataAwal`, dan tidak ada `innerHTML` untuk data pengguna/API.
