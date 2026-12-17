<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$user = require_role($pdo, ['organizer', 'admin'], 'Daftar peserta hanya untuk penyelenggara dan administrator.');

function fetch_participants(PDO $pdo, int $eventId): array
{
    $stmt = $pdo->prepare(
        "SELECT u.id AS user_id, u.nim, u.name, u.email, r.status, r.registered_at, r.attended_at
         FROM registrations r
         INNER JOIN users u ON u.id = r.user_id
         WHERE r.event_id = ?
         ORDER BY r.status = 'waitlisted', r.registered_at, r.id"
    );
    $stmt->execute([$eventId]);
    $rows = $stmt->fetchAll();

    $queue = 0;
    return array_map(function (array $r) use (&$queue): array {
        $waiting = $r['status'] === 'waitlisted';
        return [
            'user_id'        => (int)$r['user_id'],
            'nim'            => $r['nim'],
            'name'           => $r['name'],
            'email'          => $r['email'],
            'status'         => $r['status'],
            'queue_position' => $waiting ? ++$queue : null,
            'registered_at'  => $r['registered_at'],
            'attended_at'    => $r['attended_at'],
        ];
    }, $rows);
}

if ($method === 'GET') {
    $eventId = (int)($_GET['event_id'] ?? 0);
    $event = load_managed_event($pdo, $user, $eventId);
    $participants = fetch_participants($pdo, $eventId);

    if (($_GET['format'] ?? '') === 'csv') {
        $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($event['title'])), '-');
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="peserta-' . $slug . '.csv"');
        header('Cache-Control: no-store');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['No', 'NIM', 'Nama', 'Email', 'Status', 'Waktu daftar', 'Kehadiran'], ';');
        foreach ($participants as $i => $p) {
            fputcsv($out, [
                $i + 1,
                $p['nim'],
                $p['name'],
                $p['email'],
                $p['status'] === 'registered' ? 'Peserta' : 'Daftar tunggu #' . $p['queue_position'],
                $p['registered_at'],
                $p['attended_at'] ? 'Hadir ' . $p['attended_at'] : '-',
            ], ';');
        }
        fclose($out);
        exit;
    }

    json_response([
        'ok'           => true,
        'event'        => fetch_event($pdo, $eventId, $user),
        'participants' => $participants,
    ]);
}

if ($method === 'POST') {
    $input = get_json_input();
    if (($input['action'] ?? '') !== 'attendance') {
        json_response(['ok' => false, 'message' => 'Action peserta tidak dikenal.'], 400);
    }

    $eventId = (int)($input['event_id'] ?? 0);
    $participantId = (int)($input['user_id'] ?? 0);
    $attended = (bool)($input['attended'] ?? false);
    $event = load_managed_event($pdo, $user, $eventId);

    if ($event['date'] > date('Y-m-d')) {
        json_response(['ok' => false, 'message' => 'Presensi baru bisa diisi pada hari pelaksanaan event.'], 400);
    }

    $stmt = $pdo->prepare(
        "UPDATE registrations
         SET attended_at = IF(?, COALESCE(attended_at, NOW()), NULL)
         WHERE event_id = ? AND user_id = ? AND status = 'registered'"
    );
    $stmt->execute([$attended ? 1 : 0, $eventId, $participantId]);

    $check = $pdo->prepare("SELECT attended_at FROM registrations WHERE event_id = ? AND user_id = ? AND status = 'registered'");
    $check->execute([$eventId, $participantId]);
    $row = $check->fetch();
    if (!$row) {
        json_response(['ok' => false, 'message' => 'Peserta tidak ditemukan atau masih di daftar tunggu.'], 404);
    }

    json_response([
        'ok'          => true,
        'message'     => $attended ? 'Kehadiran dicatat.' : 'Tanda hadir dibatalkan.',
        'attended_at' => $row['attended_at'],
    ]);
}

json_response(['ok' => false, 'message' => 'Method tidak diizinkan.'], 405);
