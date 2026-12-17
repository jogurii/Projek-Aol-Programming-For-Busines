<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function validate_event_payload(PDO $pdo, array $input, bool $requireFutureDate = true): array
{
    $title = trim((string)($input['title'] ?? ''));
    $category = trim((string)($input['category'] ?? ''));
    $organizer = trim((string)($input['organizer'] ?? ''));
    $date = trim((string)($input['date'] ?? ''));
    $time = trim((string)($input['time'] ?? ''));
    $location = trim((string)($input['location'] ?? ''));
    $capacity = (int)($input['capacity'] ?? 0);
    $fee = trim((string)($input['fee'] ?? 'Gratis'));
    $description = trim((string)($input['description'] ?? ''));

    if ($title === '' || $category === '' || $organizer === '' || $date === '' || $time === '' || $location === '' || $description === '') {
        json_response(['ok' => false, 'message' => 'Semua field event wajib diisi.'], 400);
    }
    if (mb_strlen($title) > 100 || mb_strlen($organizer) > 100 || mb_strlen($location) > 120) {
        json_response(['ok' => false, 'message' => 'Nama event, penyelenggara, atau lokasi terlalu panjang.'], 400);
    }
    if ($capacity < 1 || $capacity > 1000) {
        json_response(['ok' => false, 'message' => 'Kuota peserta harus antara 1 sampai 1000.'], 400);
    }
    if (!in_array($fee, ['Gratis', 'Berbayar'], true)) {
        json_response(['ok' => false, 'message' => 'Biaya pendaftaran harus Gratis atau Berbayar.'], 400);
    }
    $parsedDate = DateTime::createFromFormat('!Y-m-d', $date);
    if (!$parsedDate || $parsedDate->format('Y-m-d') !== $date) {
        json_response(['ok' => false, 'message' => 'Format tanggal tidak valid (YYYY-MM-DD).'], 400);
    }
    if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $time)) {
        json_response(['ok' => false, 'message' => 'Format waktu tidak valid (HH:MM).'], 400);
    }
    if ($requireFutureDate && $date < date('Y-m-d')) {
        json_response(['ok' => false, 'message' => 'Tanggal event harus hari ini atau setelahnya.'], 400);
    }

    $catStmt = $pdo->prepare('SELECT id FROM categories WHERE name = ? LIMIT 1');
    $catStmt->execute([$category]);
    $cat = $catStmt->fetch();
    if (!$cat) {
        json_response(['ok' => false, 'message' => 'Kategori event tidak valid.'], 400);
    }

    return [
        $title,
        (int)$cat['id'],
        $organizer,
        $date,
        strlen($time) === 5 ? $time . ':00' : $time,
        $location,
        $capacity,
        $fee,
        $description,
    ];
}

if ($method === 'GET') {
    $category = trim((string)($_GET['category'] ?? 'Semua'));
    $q = trim((string)($_GET['q'] ?? ''));
    $user = get_current_user_record($pdo);

    $sql = 'SELECT v.*, u.name AS creator_name FROM v_events_summary v LEFT JOIN users u ON u.id = v.created_by WHERE 1=1';
    $params = [];

    if (($_GET['scope'] ?? '') === 'manage') {
        if (!$user || !in_array($user['role'], ['organizer', 'admin'], true)) {
            json_response(['ok' => false, 'message' => 'Menu Kelola Event khusus penyelenggara dan administrator.'], 403);
        }
        if ($user['role'] === 'organizer') {
            $sql .= ' AND v.created_by = ?';
            $params[] = $user['id'];
        }
    }

    if ($category !== '' && $category !== 'Semua') {
        $sql .= ' AND v.category = ?';
        $params[] = $category;
    }

    if ($q !== '') {
        $sql .= ' AND (v.title LIKE ? OR v.category LIKE ? OR v.organizer LIKE ? OR v.location LIKE ? OR v.description LIKE ?)';
        $like = '%' . $q . '%';
        array_push($params, $like, $like, $like, $like, $like);
    }

    $sql .= ' ORDER BY v.is_past, IF(v.is_past, NULL, v.date) ASC, v.date DESC, v.time ASC, v.id DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $regMap = fetch_registration_map($pdo, $user);
    json_response([
        'ok'             => true,
        'events'         => array_map(fn($row) => format_event_row($row, $regMap, $user), $rows),
        'registered_ids' => array_keys($regMap),
    ]);
}

$writeRoles = ['organizer', 'admin'];
$writeDenied = 'Hanya penyelenggara atau administrator yang dapat mengelola event.';

if ($method === 'POST') {
    $user = require_role($pdo, $writeRoles, $writeDenied);
    $data = validate_event_payload($pdo, get_json_input(), true);
    $data[] = $user['id'];

    $stmt = $pdo->prepare(
        'INSERT INTO events (title, category_id, organizer, event_date, event_time, location, capacity, fee, description, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute($data);

    json_response([
        'ok'      => true,
        'message' => 'Event berhasil dipublikasikan!',
        'event'   => fetch_event($pdo, (int)$pdo->lastInsertId(), $user),
    ], 201);
}

if ($method === 'PUT') {
    $user = require_role($pdo, $writeRoles, $writeDenied);
    $input = get_json_input();
    $eventId = (int)($input['id'] ?? $_GET['id'] ?? 0);
    $existing = load_managed_event($pdo, $user, $eventId);

    $data = validate_event_payload($pdo, $input, false);
    if ($data[6] < (int)$existing['registered_count']) {
        json_response([
            'ok'      => false,
            'message' => 'Kuota tidak boleh lebih kecil dari jumlah peserta yang sudah terdaftar (' . $existing['registered_count'] . ').',
        ], 400);
    }
    $data[] = $eventId;

    $stmt = $pdo->prepare(
        'UPDATE events
         SET title = ?, category_id = ?, organizer = ?, event_date = ?, event_time = ?, location = ?, capacity = ?, fee = ?, description = ?
         WHERE id = ?'
    );
    try {
        $stmt->execute($data);
    } catch (PDOException $e) {
        db_error_response($e, 'Gagal memperbarui event.');
    }

    $updated = fetch_event($pdo, $eventId, $user);
    $promoted = max(0, (int)$existing['waitlist_count'] - $updated['waitlist_count']);
    json_response([
        'ok'      => true,
        'message' => 'Event berhasil diperbarui!' . ($promoted > 0 ? " {$promoted} peserta naik dari daftar tunggu." : ''),
        'event'   => $updated,
    ]);
}

if ($method === 'DELETE') {
    $user = require_role($pdo, $writeRoles, $writeDenied);
    $eventId = (int)($_GET['id'] ?? get_json_input()['id'] ?? 0);
    load_managed_event($pdo, $user, $eventId);

    $stmt = $pdo->prepare('DELETE FROM events WHERE id = ?');
    $stmt->execute([$eventId]);

    json_response(['ok' => true, 'message' => 'Event berhasil dihapus.']);
}

json_response(['ok' => false, 'message' => 'Method tidak diizinkan.'], 405);
