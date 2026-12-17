<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $user = get_current_user_record($pdo);
    json_response([
        'ok'   => true,
        'user' => $user,
    ]);
}

if ($method !== 'POST') {
    json_response(['ok' => false, 'message' => 'Method tidak diizinkan.'], 405);
}

$input = get_json_input();
$action = trim((string)($input['action'] ?? ''));

if ($action === 'logout') {
    $_SESSION = [];
    session_regenerate_id(true);
    $_SESSION['logged_out'] = true;
    json_response([
        'ok'      => true,
        'message' => 'Berhasil keluar dari akun.',
        'user'    => null,
    ]);
}

if ($action === 'login') {
    $identifier = trim((string)($input['identifier'] ?? $input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if ($identifier === '' || $password === '') {
        json_response(['ok' => false, 'message' => 'Email/NIM dan password wajib diisi.'], 400);
    }

    $stmt = $pdo->prepare(
        'SELECT id, nim, name, email, password_hash, role, failed_logins,
                TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS lock_seconds
         FROM users WHERE email = ? OR nim = ? LIMIT 1'
    );
    $stmt->execute([$identifier, $identifier]);
    $user = $stmt->fetch();

    if ($user && (int)$user['lock_seconds'] > 0) {
        $minutes = (int)ceil((int)$user['lock_seconds'] / 60);
        json_response(['ok' => false, 'message' => "Terlalu banyak percobaan gagal. Coba lagi dalam {$minutes} menit."], 429);
    }

    if (!$user || !password_verify($password, $user['password_hash'])) {
        if ($user) {
            $fail = $pdo->prepare(
                'UPDATE users
                 SET locked_until  = IF(failed_logins + 1 >= ?, NOW() + INTERVAL ? MINUTE, locked_until),
                     failed_logins = IF(failed_logins + 1 >= ?, 0, failed_logins + 1)
                 WHERE id = ?'
            );
            $fail->execute([MAX_LOGIN_ATTEMPTS, LOCK_MINUTES, MAX_LOGIN_ATTEMPTS, $user['id']]);
            $left = MAX_LOGIN_ATTEMPTS - ((int)$user['failed_logins'] + 1);
            if ($left <= 0) {
                json_response(['ok' => false, 'message' => 'Akun dikunci ' . LOCK_MINUTES . ' menit karena terlalu banyak percobaan gagal.'], 429);
            }
            json_response(['ok' => false, 'message' => "Email/NIM atau password salah. Sisa percobaan: {$left}."], 401);
        }
        json_response(['ok' => false, 'message' => 'Email/NIM atau password salah.'], 401);
    }

    $pdo->prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?')->execute([$user['id']]);

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];
    unset($_SESSION['logged_out']);
    $user = public_user($user);

    json_response([
        'ok'      => true,
        'message' => 'Login berhasil! Selamat datang, ' . $user['name'] . '.',
        'user'    => $user,
    ]);
}

if ($action === 'change_password') {
    $user = require_auth_user($pdo);
    $current = (string)($input['current_password'] ?? '');
    $new = (string)($input['new_password'] ?? '');

    if (strlen($new) < 6) {
        json_response(['ok' => false, 'message' => 'Password baru minimal 6 karakter.'], 400);
    }
    $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
    $stmt->execute([$user['id']]);
    if (!password_verify($current, (string)$stmt->fetchColumn())) {
        json_response(['ok' => false, 'message' => 'Password lama salah.'], 400);
    }
    if ($current === $new) {
        json_response(['ok' => false, 'message' => 'Password baru harus berbeda dari password lama.'], 400);
    }

    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_BCRYPT), $user['id']]);
    session_regenerate_id(true);
    json_response(['ok' => true, 'message' => 'Password berhasil diganti.']);
}

if ($action === 'register') {
    $nim = trim((string)($input['nim'] ?? ''));
    $name = trim((string)($input['name'] ?? ''));
    $email = strtolower(trim((string)($input['email'] ?? '')));
    $password = (string)($input['password'] ?? '');

    if ($nim === '' || $name === '' || $email === '' || $password === '') {
        json_response(['ok' => false, 'message' => 'Semua field pendaftaran wajib diisi.'], 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['ok' => false, 'message' => 'Format email tidak valid.'], 400);
    }
    if (strlen($password) < 6) {
        json_response(['ok' => false, 'message' => 'Password minimal 6 karakter.'], 400);
    }
    if (strlen($nim) > 20 || mb_strlen($name) > 100 || strlen($email) > 120) {
        json_response(['ok' => false, 'message' => 'NIM, nama, atau email terlalu panjang.'], 400);
    }
    if (!preg_match('/^[0-9]{5,20}$/', $nim)) {
        json_response(['ok' => false, 'message' => 'NIM hanya boleh berisi angka (5 sampai 20 digit).'], 400);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = ? OR nim = ? LIMIT 1');
    $check->execute([$email, $nim]);
    if ($check->fetch()) {
        json_response(['ok' => false, 'message' => 'Email atau NIM sudah terdaftar.'], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $insert = $pdo->prepare('INSERT INTO users (nim, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)');
    $insert->execute([$nim, $name, $email, $hash, 'student']);

    $userId = (int)$pdo->lastInsertId();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    unset($_SESSION['logged_out']);

    json_response([
        'ok'      => true,
        'message' => 'Akun mahasiswa berhasil dibuat!',
        'user'    => public_user(['id' => $userId, 'nim' => $nim, 'name' => $name, 'email' => $email, 'role' => 'student']),
    ], 201);
}

json_response(['ok' => false, 'message' => 'Action auth tidak dikenal.'], 400);
