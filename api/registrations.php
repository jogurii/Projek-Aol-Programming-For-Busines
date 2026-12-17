<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $user = get_current_user_record($pdo);
    $regMap = fetch_registration_map($pdo, $user);
    if (!$regMap) {
        json_response(['ok' => true, 'events' => [], 'registered_ids' => []]);
    }

    $ids = array_keys($regMap);
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $stmt = $pdo->prepare("SELECT v.*, u.name AS creator_name FROM v_events_summary v LEFT JOIN users u ON u.id = v.created_by WHERE v.id IN ($placeholders) ORDER BY v.is_past, v.date, v.time");
    $stmt->execute($ids);

    json_response([
        'ok'             => true,
        'events'         => array_map(fn($row) => format_event_row($row, $regMap, $user), $stmt->fetchAll()),
        'registered_ids' => $ids,
    ]);
}

$studentOnly = 'Pendaftaran event hanya untuk akun mahasiswa.';

if ($method === 'POST') {
    $user = require_role($pdo, ['student'], $studentOnly);
    $eventId = (int)(get_json_input()['event_id'] ?? 0);
    if ($eventId <= 0) {
        json_response(['ok' => false, 'message' => 'ID event tidak valid.'], 400);
    }

    try {
        $pdo->beginTransaction();
        $call = $pdo->prepare('CALL sp_register_event(?, ?, @reg_status)');
        $call->execute([$user['id'], $eventId]);
        $call->closeCursor();
        $status = (string)$pdo->query('SELECT @reg_status')->fetchColumn();
        $pdo->commit();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        db_error_response($e, 'Gagal memproses pendaftaran. Coba lagi.');
    }

    $event = fetch_event($pdo, $eventId, $user);
    json_response([
        'ok'      => true,
        'status'  => $status,
        'message' => $status === 'waitlisted'
            ? 'Kuota penuh, kamu masuk daftar tunggu nomor ' . $event['queue_position'] . '. Kamu otomatis naik jadi peserta jika ada yang batal.'
            : 'Berhasil mendaftar! Event tersimpan di Event Saya.',
        'event'   => $event,
    ], 201);
}

if ($method === 'DELETE') {
    $user = require_role($pdo, ['student'], $studentOnly);
    $eventId = (int)($_GET['event_id'] ?? get_json_input()['event_id'] ?? 0);
    if ($eventId <= 0) {
        json_response(['ok' => false, 'message' => 'ID event tidak valid.'], 400);
    }

    try {
        $pdo->beginTransaction();
        $call = $pdo->prepare('CALL sp_cancel_registration(?, ?)');
        $call->execute([$user['id'], $eventId]);
        $call->closeCursor();
        $pdo->commit();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        db_error_response($e, 'Gagal membatalkan pendaftaran. Coba lagi.');
    }

    json_response([
        'ok'      => true,
        'message' => 'Pendaftaran event dibatalkan.',
        'event'   => fetch_event($pdo, $eventId, $user),
    ]);
}

json_response(['ok' => false, 'message' => 'Method tidak diizinkan.'], 405);
