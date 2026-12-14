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

const ALLOWED_KEYS = ['memory', 'settings', 'linked_accounts', 'logs'];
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

// Eski kurulumlara yeni sutunlari otomatik ekle
try {
    $cols = $db->query('SHOW COLUMNS FROM users')->fetchAll(PDO::FETCH_COLUMN);
    $add = ['recovery_hash' => 'VARCHAR(255) NULL', 'reset_hash' => 'VARCHAR(255) NULL',
            'reset_expires' => 'INT UNSIGNED NULL', 'reset_sent' => 'INT UNSIGNED NULL',
            'reset_tries' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0'];
    foreach ($add as $c => $def) if (!in_array($c, $cols, true)) $db->exec("ALTER TABLE users ADD COLUMN $c $def");
} catch (Throwable $e) { /* tablo yoksa durum sayfasi soyler */ }

// ── E-posta (SMTP) ── smtp.php varsa kullanilir (InfinityFree'de mail() kapali)
$smtpFile = __DIR__ . '/smtp.php';
$smtp = is_file($smtpFile) ? (require $smtpFile) : [];
function smtpReady(array $smtp): bool {
    return !empty($smtp['smtp_user']) && !empty($smtp['smtp_pass']) && strpos((string)$smtp['smtp_pass'], 'BURAYA') === false;
}

/** Kucuk SMTP istemcisi (Gmail: smtp.gmail.com 465 ssl / 587 tls). Hata varsa metnini dondurur. */
function smtpSend(array $smtp, string $to, string $subject, string $text, string $html): ?string {
    $host = (string)($smtp['smtp_host'] ?? 'smtp.gmail.com');
    $port = (int)($smtp['smtp_port'] ?? 465);
    $secure = (string)($smtp['smtp_secure'] ?? ($port === 465 ? 'ssl' : 'tls'));
    $user = (string)$smtp['smtp_user'];
    $from = (string)($smtp['from_email'] ?? $user);
    $fromName = (string)($smtp['from_name'] ?? 'JARVIS');
    $fp = @stream_socket_client(($secure === 'ssl' ? 'ssl://' : 'tcp://') . "$host:$port", $errno, $errstr, 20);
    if (!$fp) return "SMTP sunucusuna baglanilamadi ($errstr)";
    stream_set_timeout($fp, 20);
    $read = function () use ($fp): string {
        $data = '';
        while (($line = fgets($fp, 1024)) !== false) { $data .= $line; if (strlen($line) < 4 || $line[3] === ' ') break; }
        return $data;
    };
    $cmd = function (?string $c, int $expect) use ($fp, $read): string {
        if ($c !== null) fwrite($fp, $c . "\r\n");
        $r = $read();
        if ((int)substr($r, 0, 3) !== $expect) throw new RuntimeException(trim($r) ?: 'yanit yok');
        return $r;
    };
    $enc = fn(string $s): string => '=?UTF-8?B?' . base64_encode($s) . '?=';
    try {
        $cmd(null, 220);
        $cmd('EHLO jarvis.local', 250);
        if ($secure === 'tls') {
            $cmd('STARTTLS', 220);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new RuntimeException('TLS acilamadi');
            $cmd('EHLO jarvis.local', 250);
        }
        $cmd('AUTH LOGIN', 334);
        $cmd(base64_encode($user), 334);
        try { $cmd(base64_encode(str_replace(' ', '', (string)$smtp['smtp_pass'])), 235); }
        catch (RuntimeException $e) { throw new RuntimeException('Gmail girisi reddedildi: uygulama sifresini kontrol et'); }
        $cmd("MAIL FROM:<$from>", 250);
        $cmd("RCPT TO:<$to>", 250);
        $cmd('DATA', 354);
        $b = 'b' . bin2hex(random_bytes(8));
        $domain = substr(strrchr($from, '@') ?: '@jarvis.local', 1);
        $msg = "Date: " . date('r') . "\r\n"
             . "From: " . $enc($fromName) . " <$from>\r\n"
             . "To: <$to>\r\n"
             . "Subject: " . $enc($subject) . "\r\n"
             . "Message-ID: <" . bin2hex(random_bytes(12)) . "@$domain>\r\n"
             . "MIME-Version: 1.0\r\n"
             . "Content-Type: multipart/alternative; boundary=\"$b\"\r\n\r\n"
             . "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
             . chunk_split(base64_encode($text)) . "\r\n"
             . "--$b\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
             . chunk_split(base64_encode($html)) . "\r\n"
             . "--$b--\r\n";
        $cmd($msg . '.', 250);
        try { $cmd('QUIT', 221); } catch (Throwable $e) {}
        fclose($fp);
        return null;
    } catch (Throwable $e) {
        @fclose($fp);
        return $e->getMessage();
    }
}

function resetMail(string $name, string $code): array {
    $n = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $text = "Merhaba $name,\n\nJARVIS sifre sifirlama kodun: $code\n\nKod 15 dakika gecerlidir. "
          . "Bu istegi sen yapmadiysan bu e-postayi yok say; sifren degismez.\n\nJARVIS";
    $html = '<div style="background:#020c0c;padding:32px 16px;font-family:Consolas,Menlo,monospace">'
          . '<div style="max-width:440px;margin:0 auto;background:#041111;border:1px solid #006a62;border-radius:14px;padding:28px;text-align:center">'
          . '<div style="width:64px;height:64px;line-height:64px;margin:0 auto;border:2px solid #00d4c0;border-radius:50%;color:#00d4c0;font-size:28px;font-weight:bold">J</div>'
          . '<div style="color:#00d4c0;font-size:22px;letter-spacing:6px;font-weight:bold;margin-top:12px">JARVIS</div>'
          . '<p style="color:#d0f0ee;font-size:15px;margin:22px 0 6px">Merhaba ' . $n . ',</p>'
          . '<p style="color:#3a8a82;font-size:13px;margin:0 0 18px">Şifre sıfırlama kodun:</p>'
          . '<div style="display:inline-block;background:#062626;border:1px solid #00d4c0;border-radius:10px;padding:14px 22px;'
          . 'color:#00d4c0;font-size:32px;letter-spacing:10px;font-weight:bold">' . $code . '</div>'
          . '<p style="color:#3a8a82;font-size:12px;margin:18px 0 0">Kod 15 dakika geçerlidir.<br>'
          . 'Bu isteği sen yapmadıysan bu e-postayı yok say; şifren değişmez.</p></div></div>';
    return [$text, $html];
}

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
         'eposta' => smtpReady($smtp) ? 'ayarli (sifremi unuttum aktif)' : 'ayarlanmamis (smtp.php)',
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
    case 'reset_request': {
        // Sifremi unuttum: e-postaya 6 haneli kod gonder
        $email = strtolower(trim((string)($in['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Gecerli bir e-posta gir');
        if (!smtpReady($smtp)) fail('Sunucuda e-posta gonderimi ayarlanmamis (smtp.php)', 503);
        if (tooManyAttempts($db, $ip)) fail('Cok fazla deneme, 15 dakika sonra dene', 429);
        $st = $db->prepare('SELECT * FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if (!$u) {
            $db->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]);
            fail('Bu e-postayla kayitli hesap yok', 404);
        }
        $now = time();
        if (!empty($u['reset_sent']) && $now - (int)$u['reset_sent'] < 60) {
            fail('Kod az once gonderildi, ' . (60 - ($now - (int)$u['reset_sent'])) . ' sn sonra tekrar dene', 429);
        }
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        [$text, $html] = resetMail((string)$u['name'], $code);
        $err = smtpSend($smtp, $email, 'JARVIS şifre sıfırlama kodu: ' . $code, $text, $html);
        if ($err !== null) fail('E-posta gonderilemedi: ' . $err, 502);
        $db->prepare('UPDATE users SET reset_hash = ?, reset_expires = ?, reset_sent = ?, reset_tries = 0 WHERE id = ?')
           ->execute([password_hash($code, PASSWORD_DEFAULT), $now + 900, $now, (int)$u['id']]);
        out(['ok' => true, 'message' => 'Kod e-postana gonderildi']);
    }
    case 'reset_password': {
        // Ya e-postadaki 6 haneli kod (email_code) ya da kurtarma kodu (recovery_code)
        $email = strtolower(trim((string)($in['email'] ?? '')));
        $emailCode = preg_replace('/\D/', '', (string)($in['email_code'] ?? ''));
        $code = normRecovery((string)($in['recovery_code'] ?? ''));
        $pass = (string)($in['new_password'] ?? '');
        if (strlen($pass) < 8) fail('Yeni sifre en az 8 karakter olmali');
        if (tooManyAttempts($db, $ip)) fail('Cok fazla hatali deneme, 15 dakika sonra dene', 429);
        $st = $db->prepare('SELECT * FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if ($emailCode !== '') {
            if (!$u || empty($u['reset_hash'])) fail('Once e-postana kod iste', 400);
            if ((int)$u['reset_expires'] < time()) fail('Kodun suresi doldu, yeni kod iste', 410);
            if ((int)$u['reset_tries'] >= 5) fail('Cok fazla yanlis kod, yeni kod iste', 429);
            if (!password_verify($emailCode, $u['reset_hash'])) {
                $db->prepare('UPDATE users SET reset_tries = reset_tries + 1 WHERE id = ?')->execute([(int)$u['id']]);
                $db->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]);
                fail('Kod hatali', 401);
            }
            $db->prepare('UPDATE users SET reset_hash = NULL, reset_expires = NULL, reset_tries = 0 WHERE id = ?')
               ->execute([(int)$u['id']]);
        } elseif (!$u || empty($u['recovery_hash']) || !password_verify($code, $u['recovery_hash'])) {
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
