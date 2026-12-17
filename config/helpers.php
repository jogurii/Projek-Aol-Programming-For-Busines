<?php
declare(strict_types=1);

const DEMO_EMAILS = ['mahasiswa@binus.ac.id', 'dosen@binus.ac.id', 'admin@binus.ac.id'];
const ROLE_LABELS = ['student' => 'Mahasiswa', 'organizer' => 'Penyelenggara', 'admin' => 'Administrator'];

date_default_timezone_set('Asia/Jakarta');

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function guard_write_request(): void
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }
    $type = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if (strpos($type, 'application/json') !== 0) {
        json_response(['ok' => false, 'message' => 'Permintaan ditolak.'], 415);
    }
}

guard_write_request();

function get_json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function public_user(array $row): array
{
    return [
        'id'         => (int)$row['id'],
        'nim'        => $row['nim'],
        'name'       => $row['name'],
        'email'      => $row['email'],
        'role'       => $row['role'],
        'role_label' => ROLE_LABELS[$row['role']] ?? $row['role'],
        'is_demo'    => in_array($row['email'], DEMO_EMAILS, true),
    ];
}

function set_db_actor(PDO $pdo, ?int $userId): void
{
    $stmt = $pdo->prepare('SET @app_user_id = ?');
    $stmt->execute([$userId]);
}

function get_current_user_record(PDO $pdo): ?array
{
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }

    $user = null;
    if (!empty($_SESSION['user_id'])) {
        $stmt = $pdo->prepare('SELECT id, nim, name, email, role FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([(int)$_SESSION['user_id']]);
        $row = $stmt->fetch();
        if ($row) {
            $user = public_user($row);
        } else {
            unset($_SESSION['user_id']);
        }
    }

    if (!$user && empty($_SESSION['logged_out']) && empty($_SESSION['user_id'])) {
        $stmt = $pdo->prepare('SELECT id, nim, name, email, role FROM users WHERE email = ? LIMIT 1');
        $stmt->execute(['mahasiswa@binus.ac.id']);
        $demo = $stmt->fetch();
        if ($demo) {
            $_SESSION['user_id'] = (int)$demo['id'];
            $user = public_user($demo);
        }
    }

    set_db_actor($pdo, $user['id'] ?? null);
    $cache = $user;
    return $user;
}

function require_auth_user(PDO $pdo): array
{
    $user = get_current_user_record($pdo);
    if (!$user) {
        json_response([
            'ok'      => false,
            'message' => 'Silakan login terlebih dahulu untuk melakukan aksi ini.',
        ], 401);
    }
    return $user;
}

function require_role(PDO $pdo, array $roles, string $message): array
{
    $user = require_auth_user($pdo);
    if (!in_array($user['role'], $roles, true)) {
        json_response(['ok' => false, 'message' => $message], 403);
    }
    return $user;
}

function db_error_response(PDOException $e, string $fallback): void
{
    if ($e->getCode() === '45000' && isset($e->errorInfo[2])) {
        json_response(['ok' => false, 'message' => $e->errorInfo[2]], 409);
    }
    error_log('[campusevent] ' . $e->getMessage());
    json_response(['ok' => false, 'message' => $fallback], 500);
}

function can_manage_event(?array $user, $createdBy): bool
{
    if (!$user) {
        return false;
    }
    if ($user['role'] === 'admin') {
        return true;
    }
    return $user['role'] === 'organizer' && $createdBy !== null && (int)$createdBy === $user['id'];
}

function load_managed_event(PDO $pdo, array $user, int $eventId): array
{
    if ($eventId <= 0) {
        json_response(['ok' => false, 'message' => 'ID event tidak valid.'], 400);
    }
    $stmt = $pdo->prepare('SELECT * FROM v_events_summary WHERE id = ? LIMIT 1');
    $stmt->execute([$eventId]);
    $event = $stmt->fetch();
    if (!$event) {
        json_response(['ok' => false, 'message' => 'Event tidak ditemukan.'], 404);
    }
    if (!can_manage_event($user, $event['created_by'])) {
        json_response(['ok' => false, 'message' => 'Kamu hanya dapat mengelola event yang kamu buat sendiri.'], 403);
    }
    return $event;
}

function fetch_registration_map(PDO $pdo, ?array $user): array
{
    if (!$user || $user['role'] !== 'student') {
        return [];
    }
    $stmt = $pdo->prepare(
        "SELECT r.event_id, r.status, r.registered_at, r.attended_at,
                (SELECT COUNT(*) FROM registrations w
                  WHERE w.event_id = r.event_id AND w.status = 'waitlisted'
                    AND (w.registered_at < r.registered_at OR (w.registered_at = r.registered_at AND w.id <= r.id))) AS queue_position
         FROM registrations r
         WHERE r.user_id = ?"
    );
    $stmt->execute([$user['id']]);
    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[(int)$row['event_id']] = [
            'status'         => $row['status'],
            'registered_at'  => $row['registered_at'],
            'attended'       => $row['attended_at'] !== null,
            'queue_position' => $row['status'] === 'waitlisted' ? (int)$row['queue_position'] : null,
        ];
    }
    return $map;
}

function format_event_row(array $row, array $regMap = [], ?array $user = null): array
{
    $id = (int)$row['id'];
    $mine = $regMap[$id] ?? null;
    return [
        'id'               => $id,
        'code'             => 'E' . $id,
        'title'            => $row['title'],
        'category'         => $row['category'],
        'category_icon'    => $row['category_icon'],
        'cover_class'      => $row['cover_class'],
        'organizer'        => $row['organizer'],
        'date'             => $row['date'],
        'time'             => $row['time'],
        'location'         => $row['location'],
        'capacity'         => (int)$row['capacity'],
        'registered_count' => (int)$row['registered_count'],
        'waitlist_count'   => (int)$row['waitlist_count'],
        'attended_count'   => (int)$row['attended_count'],
        'remaining_quota'  => (int)$row['remaining_quota'],
        'fee'              => $row['fee'],
        'description'      => $row['description'],
        'created_by'       => $row['created_by'] !== null ? (int)$row['created_by'] : null,
        'creator_name'     => $row['creator_name'] ?? null,
        'is_past'          => (bool)$row['is_past'],
        'can_manage'       => can_manage_event($user, $row['created_by']),
        'my_status'        => $mine['status'] ?? null,
        'queue_position'   => $mine['queue_position'] ?? null,
        'attended'         => $mine['attended'] ?? false,
        'registered_at'    => $mine['registered_at'] ?? null,
    ];
}

function fetch_event(PDO $pdo, int $eventId, ?array $user): ?array
{
    $stmt = $pdo->prepare('SELECT v.*, u.name AS creator_name FROM v_events_summary v LEFT JOIN users u ON u.id = v.created_by WHERE v.id = ? LIMIT 1');
    $stmt->execute([$eventId]);
    $row = $stmt->fetch();
    return $row ? format_event_row($row, fetch_registration_map($pdo, $user), $user) : null;
}
