<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$admin = require_role($pdo, ['admin'], 'Admin Panel hanya untuk administrator.');

if ($method === 'GET') {
    $stats = $pdo->query('SELECT * FROM v_admin_stats')->fetch();
    $stats = array_map('intval', $stats ?: []);

    $users = $pdo->query(
        'SELECT u.id, u.nim, u.name, u.email, u.role, u.created_at,
                (SELECT COUNT(*) FROM events e WHERE e.created_by = u.id)       AS events_created,
                (SELECT COUNT(*) FROM registrations r WHERE r.user_id = u.id)   AS registrations
         FROM users u
         ORDER BY FIELD(u.role, \'admin\', \'organizer\', \'student\'), u.name'
    )->fetchAll();

    $users = array_map(function (array $u) use ($admin): array {
        $out = public_user($u);
        $out['created_at'] = $u['created_at'];
        $out['events_created'] = (int)$u['events_created'];
        $out['registrations'] = (int)$u['registrations'];
        $out['is_self'] = $out['id'] === $admin['id'];
        return $out;
    }, $users);

    $categories = array_map(fn(array $c): array => [
        'category'         => $c['category'],
        'icon'             => $c['icon'],
        'total_events'     => (int)$c['total_events'],
        'total_capacity'   => (int)$c['total_capacity'],
        'total_registered' => (int)$c['total_registered'],
        'total_waitlisted' => (int)$c['total_waitlisted'],
        'total_attended'   => (int)$c['total_attended'],
        'fill_rate'        => (float)$c['fill_rate'],
    ], $pdo->query('SELECT * FROM v_category_report ORDER BY total_registered DESC, category')->fetchAll());

    $topEvents = array_map(fn(array $e): array => [
        'id'               => (int)$e['id'],
        'title'            => $e['title'],
        'date'             => $e['date'],
        'capacity'         => (int)$e['capacity'],
        'registered_count' => (int)$e['registered_count'],
        'waitlist_count'   => (int)$e['waitlist_count'],
        'fill_rate'        => (float)$e['fill_rate'],
    ], $pdo->query(
        'SELECT id, title, date, capacity, registered_count, waitlist_count,
                ROUND(registered_count / capacity * 100, 1) AS fill_rate
         FROM v_events_summary
         ORDER BY fill_rate DESC, waitlist_count DESC, registered_count DESC
         LIMIT 5'
    )->fetchAll());

    $activity = $pdo->query(
        'SELECT a.action, a.description, a.created_at, u.name AS actor_name
         FROM activity_log a
         LEFT JOIN users u ON u.id = a.actor_id
         ORDER BY a.id DESC
         LIMIT 30'
    )->fetchAll();

    json_response([
        'ok'         => true,
        'stats'      => $stats,
        'users'      => $users,
        'categories' => $categories,
        'top_events' => $topEvents,
        'activity'   => $activity,
    ]);
}

if ($method === 'POST') {
    $input = get_json_input();
    if (($input['action'] ?? '') !== 'set_role') {
        json_response(['ok' => false, 'message' => 'Action admin tidak dikenal.'], 400);
    }

    $userId = (int)($input['user_id'] ?? 0);
    $role = (string)($input['role'] ?? '');

    if (!array_key_exists($role, ROLE_LABELS)) {
        json_response(['ok' => false, 'message' => 'Role tidak valid.'], 400);
    }
    if ($userId === $admin['id']) {
        json_response(['ok' => false, 'message' => 'Kamu tidak dapat mengubah role akunmu sendiri.'], 400);
    }

    $stmt = $pdo->prepare('SELECT id, nim, name, email, role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $target = $stmt->fetch();
    if (!$target) {
        json_response(['ok' => false, 'message' => 'User tidak ditemukan.'], 404);
    }

    $update = $pdo->prepare('UPDATE users SET role = ? WHERE id = ?');
    $update->execute([$role, $userId]);
    $target['role'] = $role;

    json_response([
        'ok'      => true,
        'message' => $target['name'] . ' sekarang berperan sebagai ' . ROLE_LABELS[$role] . '.',
        'user'    => public_user($target),
    ]);
}

json_response(['ok' => false, 'message' => 'Method tidak diizinkan.'], 405);
