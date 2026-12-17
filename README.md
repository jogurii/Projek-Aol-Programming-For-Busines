# CampusEvent

Aplikasi web untuk menemukan, mendaftar, dan mengelola acara kampus. Proyek ini merupakan tugas kolaborasi AoL antara **Information Systems** (Frontend) dan **Computer Science** (Backend).

- **Frontend:** HTML, CSS, JavaScript (`index.html`, `style.css`, `script.js`)
- **Backend:** PHP 8+ dengan PDO prepared statement (`config/`, `api/`)
- **Database:** MySQL / MariaDB (`database.sql`)

---

## Fitur Utama

### Per role

| Role | Yang bisa dilakukan |
|---|---|
| **Mahasiswa** | Menjelajahi dan mencari event, mendaftar, masuk daftar tunggu jika kuota penuh, membatalkan pendaftaran, melihat riwayat di **Event Saya** termasuk status kehadiran. |
| **Penyelenggara** | Membuat, mengubah, dan menghapus event miliknya sendiri, melihat daftar peserta dan antrean, mengisi presensi, dan mengunduh daftar peserta dalam format CSV (bisa dibuka di Excel). |
| **Administrator** | Semua kemampuan penyelenggara untuk seluruh event, statistik sistem, laporan per kategori, event terpopuler, log aktivitas, dan mengubah role pengguna. |

### Fitur penting

- **Kuota real-time dan daftar tunggu otomatis.** Ketika kuota penuh, pendaftar berikutnya masuk antrean. Jika ada peserta yang batal atau penyelenggara menaikkan kuota, antrean teratas otomatis naik menjadi peserta.
- **Presensi.** Penyelenggara mencentang peserta yang hadir mulai hari pelaksanaan event. Mahasiswa melihat tanda "Hadir ✓" pada event yang sudah selesai.
- **Export CSV** daftar peserta per event, termasuk status antrean dan waktu hadir.
- **Laporan dan log aktivitas** di Admin Panel, langsung diambil dari view dan tabel log di database.
- **Keamanan akun.** Password di-hash dengan bcrypt, akun dikunci 5 menit setelah 5 kali salah password, pengguna bisa mengganti password sendiri, dan session diperbarui setiap login.
- **Keamanan API.** Semua query memakai prepared statement, hak akses dan kepemilikan event dicek di server, request tulis wajib berformat JSON (proteksi CSRF dasar), dan pesan error database tidak ditampilkan ke browser.
- **Data demo selalu relevan.** Tanggal event pada data awal dihitung dari tanggal hari ini saat `database.sql` di-import, jadi demo tidak pernah berisi event yang semuanya sudah lewat.

---

## Struktur Proyek

```text
campusevent/
├── index.html             # Halaman utama aplikasi (Frontend IS)
├── style.css              # Styling tampilan aplikasi (Frontend IS)
├── script.js              # Logika frontend & koneksi ke REST API PHP
├── database.sql           # Tabel, view, stored procedure, trigger, dan data awal
├── config/
│   ├── db.php             # Koneksi PDO ke MySQL (lokal / cloud)
│   └── helpers.php        # Respons JSON, session, cek role, format data event
└── api/
    ├── auth.php           # Login, register, logout, ganti password
    ├── events.php         # CRUD event
    ├── registrations.php  # Daftar, masuk antrean, dan batal (memanggil stored procedure)
    ├── participants.php   # Daftar peserta, presensi, export CSV
    └── admin.php          # Statistik, laporan, log aktivitas, ubah role
```

---

## Cara Menjalankan di Komputer Baru (Step-by-Step)

Panduan ini bisa diikuti dari nol pada komputer yang belum pernah terpasang PHP maupun MySQL.

### Langkah 1: Install XAMPP
1. Unduh **XAMPP** (pilih versi **PHP 8.0 atau lebih baru**) dari situs resmi: https://www.apachefriends.org/
2. Jalankan installer sampai selesai (pastikan komponen **Apache**, **MySQL**, **PHP**, dan **phpMyAdmin** tercentang).
3. Catat lokasi folder instalasi XAMPP (umumnya `C:\xampp` di Windows, atau `/Applications/XAMPP` di macOS).

### Langkah 2: Salin Proyek ke Folder `htdocs`
Pilih salah satu cara berikut:

**Cara A, download ZIP dari GitHub:**
1. Buka halaman repository ini di GitHub, klik tombol **Code → Download ZIP**.
2. Ekstrak file ZIP tersebut.
3. Pindahkan folder hasil ekstrak ke dalam folder `htdocs` milik XAMPP, lalu ubah nama foldernya menjadi `campusevent`:
   - Windows: `C:\xampp\htdocs\campusevent` *(sesuaikan drive jika XAMPP di-install di drive lain, misalnya `D:\xampp\htdocs\campusevent`)*
   - macOS: `/Applications/XAMPP/htdocs/campusevent`
4. Pastikan di dalam folder `campusevent` **langsung** berisi file `index.html`, `database.sql`, folder `api/`, dan folder `config/` (bukan folder ganda seperti `campusevent/Projek-Aol-.../index.html`).

**Cara B, menggunakan Git:**
Buka terminal/Command Prompt di dalam folder `htdocs` XAMPP, lalu jalankan:
```bash
git clone https://github.com/jhosesimbolon306-droid/Projek-Aol-Programming-For-Busines.git campusevent
```

### Langkah 3: Nyalakan Apache dan MySQL
1. Buka **XAMPP Control Panel**.
2. Klik tombol **Start** pada baris **Apache**.
3. Klik tombol **Start** pada baris **MySQL**.
4. Tunggu sampai keduanya menampilkan status berwarna hijau dan nomor port muncul (standar: Apache `80`, MySQL `3306`).

### Langkah 4: Import Database (`database.sql`)
1. Buka browser, lalu masuk ke **phpMyAdmin**:
   ```text
   http://localhost/phpmyadmin/
   ```
2. Klik tab **Import** di menu bagian atas.
3. Pada bagian *File to import*, klik **Choose File**, lalu pilih file `database.sql` dari folder `htdocs/campusevent`.
4. Gulir ke bawah lalu klik tombol **Import** (atau **Go**).
5. Jika berhasil, database **`campusevent_db`** muncul di panel kiri dengan 5 tabel, 3 view, 3 stored procedure, dan 9 trigger, sudah terisi 8 event contoh, 9 akun, dan beberapa pendaftaran.

> **Catatan:** `database.sql` menghapus dan membuat ulang semua tabel. Import ulang file ini kapan saja untuk mengembalikan data demo ke kondisi awal.

### Langkah 5: Cek Konfigurasi Koneksi (Opsional)
Buka `config/db.php` hanya jika pengaturan MySQL di komputermu berbeda dari bawaan XAMPP:
- **Host:** `127.0.0.1`
- **Port:** `3306`
- **Database:** `campusevent_db`
- **User:** `root`
- **Password:** *(kosong)*

### Langkah 6: Jalankan Aplikasi di Browser
1. Buka browser (Chrome / Edge / Firefox) dan akses:
   ```text
   http://localhost/campusevent/
   ```
2. **Penting:** jangan membuka `index.html` dengan cara double-click langsung dari File Explorer (`file:///...`), karena browser tidak bisa menjalankan PHP dan MySQL tanpa server Apache.
3. Pada kunjungan pertama, aplikasi otomatis masuk ke akun mahasiswa demo. Untuk berganti akun, klik profil di pojok kiri bawah sidebar (atau avatar di pojok kanan atas). Akun demo bisa diisi dengan satu klik dari modal login.

**Akun Demo:**

| Role | Email | Password |
|---|---|---|
| Mahasiswa | `mahasiswa@binus.ac.id` (NIM `2702000001`) | `password123` |
| Penyelenggara | `dosen@binus.ac.id` | `Dosen123!` |
| Administrator | `admin@binus.ac.id` | `Admin123!` |

Enam akun mahasiswa contoh lainnya (misalnya `andi.pratama@binus.ac.id`) memakai password `password123`.

### Skenario demo singkat
1. **Mahasiswa:** buka event *Git & GitHub untuk Pemula* yang kuotanya penuh, klik *masuk daftar tunggu*, lalu lihat nomor antrean di **Event Saya**.
2. **Penyelenggara:** buka **Kelola Event**, klik **Peserta** pada event yang sama untuk melihat antrean. Edit event tersebut dan naikkan kuota, lalu lihat antrean otomatis naik menjadi peserta.
3. **Penyelenggara:** buka **Peserta** pada *Campus Coding Night* (event yang sudah lewat), centang kehadiran, lalu klik **Export CSV**.
4. **Administrator:** buka **Admin Panel** untuk melihat statistik, laporan per kategori, event terpopuler, dan log aktivitas dari langkah-langkah sebelumnya.

---

## Rancangan Database

### ERD

```mermaid
erDiagram
    users ||--o{ events : "membuat (created_by)"
    users ||--o{ registrations : "mendaftar"
    events ||--o{ registrations : "memiliki peserta"
    categories ||--o{ events : "mengelompokkan"
    users ||--o{ activity_log : "melakukan (actor_id)"

    users {
        INT id PK
        VARCHAR nim UK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM role "student | organizer | admin"
        TINYINT failed_logins
        DATETIME locked_until
        TIMESTAMP created_at
    }
    categories {
        TINYINT id PK
        VARCHAR name UK
        VARCHAR icon
        VARCHAR cover_class
    }
    events {
        INT id PK
        VARCHAR title
        TINYINT category_id FK
        VARCHAR organizer
        DATE event_date
        TIME event_time
        VARCHAR location
        INT capacity "CHECK 1..1000"
        ENUM fee "Gratis | Berbayar"
        TEXT description
        INT created_by FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    registrations {
        INT id PK
        INT user_id FK
        INT event_id FK
        ENUM status "registered | waitlisted"
        TIMESTAMP registered_at
        DATETIME attended_at
    }
    activity_log {
        INT id PK
        INT actor_id FK
        VARCHAR action
        VARCHAR description
        TIMESTAMP created_at
    }
```

### Normalisasi (3NF)

- Setiap tabel punya primary key tunggal, dan semua kolom bernilai atomik (1NF).
- Nama dan ikon kategori dipisah ke tabel `categories`, sehingga `events` hanya menyimpan `category_id` dan tidak ada data kategori yang berulang (2NF dan 3NF).
- Jumlah peserta, sisa kuota, dan jumlah hadir **tidak disimpan** sebagai kolom, tetapi dihitung dari `registrations` melalui view. Dengan begitu angka kuota tidak pernah tidak sinkron.
- `registrations` adalah tabel relasi *many-to-many* antara `users` dan `events`, dengan `UNIQUE (user_id, event_id)` agar satu mahasiswa tidak bisa mendaftar dua kali.

### Constraint dan relasi

| Aturan | Fungsi |
|---|---|
| `UNIQUE (nim)`, `UNIQUE (email)` | Tidak ada akun ganda |
| `UNIQUE (user_id, event_id)` | Satu mahasiswa hanya sekali per event |
| `CHECK (capacity BETWEEN 1 AND 1000)` | Kuota event selalu valid |
| `fk_registrations_event ON DELETE CASCADE` | Menghapus event otomatis menghapus pendaftarannya |
| `fk_events_category ON DELETE RESTRICT` | Kategori yang masih dipakai tidak bisa dihapus |
| `fk_events_user ON DELETE SET NULL` | Event tetap ada walaupun akun pembuatnya dihapus |

### View

| View | Isi |
|---|---|
| `v_events_summary` | Detail event + kategori, jumlah peserta, antrean, hadir, sisa kuota, dan status sudah lewat |
| `v_admin_stats` | Ringkasan jumlah pengguna per role, event, pendaftaran, antrean, dan kehadiran |
| `v_category_report` | Laporan per kategori: jumlah event, kapasitas, peserta, antrean, hadir, dan persentase keterisian |

### Stored procedure

| Procedure | Fungsi |
|---|---|
| `sp_register_event(user, event, OUT status)` | Mengunci baris event (`SELECT ... FOR UPDATE`), menolak pendaftaran ganda, lalu menyimpan pendaftaran. Status `registered` atau `waitlisted` dikembalikan ke PHP. |
| `sp_cancel_registration(user, event)` | Menghapus pendaftaran, lalu memanggil `sp_promote_waitlist` jika yang batal adalah peserta. |
| `sp_promote_waitlist(event)` | Menaikkan antrean teratas menjadi peserta sebanyak kursi yang kosong. |

PHP memanggil procedure di dalam transaksi, sehingga dua mahasiswa yang mendaftar di detik yang sama tidak bisa sama-sama mendapat kursi terakhir.

### Trigger

| Trigger | Fungsi |
|---|---|
| `trg_registrations_before_insert` | Menolak pendaftaran ke event yang sudah lewat, dan menentukan status `registered` atau `waitlisted` berdasarkan kuota |
| `trg_events_before_update` | Menolak pengecilan kuota di bawah jumlah peserta yang sudah terdaftar |
| `trg_events_after_update` | Menjalankan `sp_promote_waitlist` saat kuota dinaikkan |
| `trg_registrations_after_insert/update/delete`, `trg_events_after_insert/update/delete`, `trg_users_after_update` | Mencatat setiap pendaftaran, pembatalan, kenaikan antrean, presensi, perubahan event, dan perubahan role ke `activity_log` |

Aturan kuota dan event yang sudah lewat tetap berlaku walaupun data diubah langsung lewat phpMyAdmin. Untuk log aktivitas, PHP mengirim ID pengguna yang sedang login melalui variabel sesi MySQL `@app_user_id`, sehingga trigger tahu siapa pelakunya.

---

## Daftar API Endpoint

| Endpoint | Method | Akses | Fungsi |
|---|---|---|---|
| `api/auth.php` | `GET` | Semua | Data pengguna yang sedang aktif |
| `api/auth.php` | `POST` | Semua | `action`: `login`, `register` (mahasiswa), `logout`, `change_password` |
| `api/events.php` | `GET` | Semua | Daftar event (`?category=`, `?q=`); `?scope=manage` untuk daftar Kelola Event |
| `api/events.php` | `POST` | Penyelenggara, Admin | Membuat event baru |
| `api/events.php` | `PUT` | Pemilik event, Admin | Memperbarui event; menaikkan kuota otomatis memproses antrean |
| `api/events.php` | `DELETE` | Pemilik event, Admin | Menghapus event (`?id=`) |
| `api/registrations.php` | `GET` | Mahasiswa | Event milik akun aktif beserta status dan nomor antrean |
| `api/registrations.php` | `POST` | Mahasiswa | Mendaftar atau masuk antrean (`CALL sp_register_event`) |
| `api/registrations.php` | `DELETE` | Mahasiswa | Membatalkan pendaftaran (`CALL sp_cancel_registration`, `?event_id=`) |
| `api/participants.php` | `GET` | Pemilik event, Admin | Daftar peserta (`?event_id=`); tambah `&format=csv` untuk unduhan CSV |
| `api/participants.php` | `POST` | Pemilik event, Admin | `action: attendance` untuk mencatat atau membatalkan kehadiran |
| `api/admin.php` | `GET` | Admin | Statistik, pengguna, laporan kategori, event terpopuler, log aktivitas |
| `api/admin.php` | `POST` | Admin | `action: set_role` untuk mengubah role pengguna lain |

Semua request `POST`, `PUT`, dan `DELETE` wajib memakai header `Content-Type: application/json`.

---

## Troubleshooting Umum

- **Event tidak muncul / muncul pesan gagal terhubung ke server:**
  Pastikan alamat di browser diawali `http://localhost/campusevent/` (bukan `file://`), layanan **Apache** dan **MySQL** di XAMPP sudah hijau, dan `database.sql` sudah di-import.
- **Import gagal dengan pesan tentang `DELIMITER` atau `TRIGGER`:**
  Import melalui tab **Import** di phpMyAdmin (bukan tab SQL), atau lewat command line: `mysql -u root < database.sql`.
- **Port Apache 80 atau MySQL 3306 bentrok di XAMPP:**
  Jika Apache memakai port lain (misalnya `8080`), akses aplikasi melalui `http://localhost:8080/campusevent/`. Jika MySQL memakai port lain (misalnya `3307`), ubah port di `config/db.php`.
- **Login terkunci setelah salah password:** tunggu 5 menit, atau import ulang `database.sql`.
- **Tampilan atau script lama masih terbaca setelah update file:**
  Tekan **`Ctrl + Shift + R`** (hard refresh) di browser untuk membersihkan cache.

---

## Menjalankan di Hosting / Cloud MySQL (Opsional)

1. Upload seluruh file proyek ke folder `htdocs` / `public_html` hosting.
2. Sebelum import `database.sql` di phpMyAdmin hosting, hapus baris `CREATE DATABASE ...` dan `USE campusevent_db;` di bagian atas, lalu pilih database yang disediakan hosting. Pastikan hosting mengizinkan stored procedure dan trigger.
3. Sesuaikan kredensial database di `config/db.php` (atau melalui environment variable `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL_CA`).
4. Ganti password semua akun demo sebelum aplikasi dibuka untuk umum.
