<?php
/**
 * JARVIS hesap API'si — Android uygulamasi bu dosyayla konusur, MySQL'e
 * yalnizca bu sunucu baglanir (veritabani sifresi telefonda durmaz).
 *
 * Istek: POST api.php, govde JSON {"action": "...", ...}
 * Yetki: "Authorization: Bearer <token>" (register/login haric)
 */
declare(strict_types=1);
// PHP uyarilari JSON'u bozmasin (ucretsiz hostinglerde display_errors acik olabiliyor)
ini_set('display_errors', '0');
error_reporting(0);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const ALLOWED_KEYS = ['memory', 'settings', 'linked_accounts'];
const MAX_DATA_BYTES = 2_000_000;

function out(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $msg, int $code = 400): void { out(['ok' => false, 'error' => $msg], $code); }

$isGet = ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET';
if (!$isGet && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail('Yalnizca POST', 405);

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) fail('Sunucu ayarlanmamis: config.php yok', 500);
$cfg = require $cfgFile;

try {
    $db = new PDO(
        "mysql:host={$cfg['db_host']};dbname={$cfg['db_name']};charset=utf8mb4",
        $cfg['db_user'], $cfg['db_pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
         PDO::ATTR_EMULATE_PREPARES => false]
    );
} catch (Throwable $e) {
    $code = (int)($e->errorInfo[1] ?? $e->getCode());
    $hint = [1045 => 'MySQL kullanici adi veya sifre yanlis (config.php db_user/db_pass)',
             1044 => 'Kullanicinin bu veritabanina yetkisi yok (config.php db_name)',
             1049 => 'Veritabani adi yanlis (config.php db_name)',
             2002 => 'MySQL sunucu adi yanlis (config.php db_host)',
             2005 => 'MySQL sunucu adi yanlis (config.php db_host)'][$code] ?? "MySQL hatasi $code";
    fail('Veritabanina baglanilamadi: ' . $hint, 500);
}

// Eski kurulumlara kurtarma kodu sutununu otomatik ekle
try {
    if (!$db->query("SHOW COLUMNS FROM users LIKE 'recovery_hash'")->fetch()) {
        $db->exec('ALTER TABLE users ADD COLUMN recovery_hash VARCHAR(255) NULL');
    }
} catch (Throwable $e) { /* tablo yoksa durum sayfasi soyler */ }

/** Kurtarma kodu: XXXX-XXXX-XXXX (karisan harfler yok). Veritabaninda yalnizca ozeti tutulur. */
function newRecovery(PDO $db, int $uid): string {
    $abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $raw = '';
    for ($i = 0; $i < 12; $i++) $raw .= $abc[random_int(0, strlen($abc) - 1)];
    $db->prepare('UPDATE users SET recovery_hash = ? WHERE id = ?')->execute([password_hash($raw, PASSWORD_DEFAULT), $uid]);
    return implode('-', str_split($raw, 4));
}
function normRecovery(string $c): string { return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $c)); }

// Tarayicidan acinca durum sayfasi: kurulum dogru mu?
if ($isGet) {
    $need = ['users', 'auth_tokens', 'user_data', 'login_attempts'];
    $have = $db->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    $missing = array_values(array_diff($need, $have));
    out(['ok' => !$missing, 'service' => 'JARVIS API', 'database' => 'bagli',
         'tables' => $missing ? ('Eksik tablolar: ' . implode(', ', $missing) . ' (schema.sql ice aktarilmali)') : 'tamam',
         'php' => PHP_VERSION]);
}

$raw = file_get_contents('php://input') ?: '';
if (strlen($raw) > MAX_DATA_BYTES + 10000) fail('Istek cok buyuk', 413);
$in = json_decode($raw, true);
// Bazi hostingler JSON govdesini iletmez: form olarak gelen veri de kabul edilir
if (!is_array($in) && !empty($_POST)) {
    $in = isset($_POST['payload']) ? json_decode((string)$_POST['payload'], true) : $_POST;
}
if (!is_array($in)) fail('Gecersiz istek: govde bos geldi (' . strlen($raw) . ' bayt)');
$action = (string)($in['action'] ?? '');
$ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);

function bearer(): string {
    global $in;
    // Bazi ucretsiz hostingler Authorization basligini siler: govdedeki token da kabul edilir
    if (is_array($in) && isset($in['token']) && preg_match('/^[a-f0-9]{64}$/i', (string)$in['token'])) {
        return strtolower((string)$in['token']);
    }
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($h === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $h = $v;
    }
    return preg_match('/^Bearer\s+([a-f0-9]{64})$/i', trim($h), $m) ? strtolower($m[1]) : '';
}

function userOut(array $u): array {
    return ['id' => (int)$u['id'], 'email' => $u['email'], 'name' => $u['name'], 'created_at' => $u['created_at']];
}

function issueToken(PDO $db, int $uid, string $device): string {
    $tok = bin2hex(random_bytes(32));
    $db->prepare('INSERT INTO auth_tokens (token_hash, user_id, device) VALUES (?, ?, ?)')
       ->execute([hash('sha256', $tok), $uid, mb_substr($device, 0, 120)]);
    return $tok;
}

function requireUser(PDO $db): array {
    $tok = bearer();
    if ($tok === '') fail('Giris gerekli', 401);
    $st = $db->prepare('SELECT u.* FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?');
    $st->execute([hash('sha256', $tok)]);
    $u = $st->fetch();
    if (!$u) fail('Oturum gecersiz, tekrar giris yap', 401);
    $db->prepare('UPDATE auth_tokens SET last_used = NOW() WHERE token_hash = ?')->execute([hash('sha256', $tok)]);
    return $u;
}

function tooManyAttempts(PDO $db, string $ip): bool {
    $db->exec('DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 1 DAY');
    $st = $db->prepare('SELECT COUNT(*) c FROM login_attempts WHERE ip = ? AND created_at > NOW() - INTERVAL 15 MINUTE');
    $st->execute([$ip]);
    return (int)$st->fetch()['c'] >= 10;
}

switch ($action) {
    case 'register': {
        $email = strtolower(trim((string)($in['email'] ?? '')));
        $name = trim((string)($in['name'] ?? ''));
        $pass = (string)($in['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Gecerli bir e-posta gir');
        if ($name === '' || mb_strlen($name) > 100) fail('Adini gir');
        if (strlen($pass) < 8) fail('Sifre en az 8 karakter olmali');
        if (tooManyAttempts($db, $ip)) fail('Cok fazla deneme, 15 dakika sonra dene', 429);
        $st = $db->prepare('SELECT id FROM users WHERE email = ?');
        $st->execute([$email]);
        if ($st->fetch()) fail('Bu e-posta zaten kayitli', 409);
        $db->prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
           ->execute([$email, $name, password_hash($pass, PASSWORD_DEFAULT)]);
        $uid = (int)$db->lastInsertId();
        $st = $db->prepare('SELECT * FROM users WHERE id = ?'); $st->execute([$uid]);
        out(['ok' => true, 'token' => issueToken($db, $uid, (string)($in['device'] ?? '')), 'user' => userOut($st->fetch()),
             'recovery_code' => newRecovery($db, $uid)]);
    }
    case 'recovery_new': {
        $u = requireUser($db);
        out(['ok' => true, 'recovery_code' => newRecovery($db, (int)$u['id'])]);
    }
    case 'reset_password': {
        $email = strtolower(trim((string)($in['email'] ?? '')));
        $code = normRecovery((string)($in['recovery_code'] ?? ''));
        $pass = (string)($in['new_password'] ?? '');
        if (strlen($pass) < 8) fail('Yeni sifre en az 8 karakter olmali');
        if (tooManyAttempts($db, $ip)) fail('Cok fazla hatali deneme, 15 dakika sonra dene', 429);
        $st = $db->prepare('SELECT * FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if (!$u || empty($u['recovery_hash']) || !password_verify($code, $u['recovery_hash'])) {
            $db->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]);
            fail('E-posta veya kurtarma kodu hatali', 401);
        }
        $uid = (int)$u['id'];
        $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($pass, PASSWORD_DEFAULT), $uid]);
        // Tum eski oturumlar kapanir; kod tek kullanimlik, yenisi verilir
        $db->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([$uid]);
        out(['ok' => true, 'token' => issueToken($db, $uid, (string)($in['device'] ?? '')), 'user' => userOut($u),
             'recovery_code' => newRecovery($db, $uid)]);
    }
    case 'login': {
        $email = strtolower(trim((string)($in['email'] ?? '')));
        $pass = (string)($in['password'] ?? '');
        if (tooManyAttempts($db, $ip)) fail('Cok fazla hatali deneme, 15 dakika sonra dene', 429);
        $st = $db->prepare('SELECT * FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if (!$u || !password_verify($pass, $u['password_hash'])) {
            $db->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]);
            fail('E-posta veya sifre hatali', 401);
        }
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
            $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
               ->execute([password_hash($pass, PASSWORD_DEFAULT), $u['id']]);
        }
        out(['ok' => true, 'token' => issueToken($db, (int)$u['id'], (string)($in['device'] ?? '')), 'user' => userOut($u)]);
    }
    case 'me': {
        $u = requireUser($db);
        out(['ok' => true, 'user' => userOut($u)]);
    }
    case 'logout': {
        $tok = bearer();
        if ($tok !== '') $db->prepare('DELETE FROM auth_tokens WHERE token_hash = ?')->execute([hash('sha256', $tok)]);
        out(['ok' => true]);
    }
    case 'push': {
        $u = requireUser($db);
        $items = $in['items'] ?? null;
        if (!is_array($items)) fail('items gerekli');
        $st = $db->prepare('INSERT INTO user_data (user_id, data_key, data_json) VALUES (?, ?, ?)
                            ON DUPLICATE KEY UPDATE data_json = VALUES(data_json)');
        $saved = [];
        foreach ($items as $k => $v) {
            if (!in_array($k, ALLOWED_KEYS, true)) continue;
            $json = json_encode($v, JSON_UNESCAPED_UNICODE);
            if ($json === false || strlen($json) > MAX_DATA_BYTES) fail("$k cok buyuk", 413);
            $st->execute([(int)$u['id'], $k, $json]);
            $saved[] = $k;
        }
        out(['ok' => true, 'saved' => $saved]);
    }
    case 'pull': {
        $u = requireUser($db);
        $st = $db->prepare('SELECT data_key, data_json, updated_at FROM user_data WHERE user_id = ?');
        $st->execute([(int)$u['id']]);
        $items = new stdClass();
        foreach ($st->fetchAll() as $r) $items->{$r['data_key']} = json_decode($r['data_json'], true);
        out(['ok' => true, 'items' => $items]);
    }
    case 'delete_account': {
        $u = requireUser($db);
        if (!password_verify((string)($in['password'] ?? ''), $u['password_hash'])) fail('Sifre hatali', 401);
        $db->prepare('DELETE FROM users WHERE id = ?')->execute([(int)$u['id']]);
        out(['ok' => true]);
    }
    default:
        fail('Bilinmeyen islem');
}
