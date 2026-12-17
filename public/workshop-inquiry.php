<?php
declare(strict_types=1);
ini_set('display_errors', '0');
/* Same-origin endpoint. Siteverify and the private server mail configuration are mandatory. */
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, private, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header('Cross-Origin-Resource-Policy: same-origin');

const WORKSHOP_ORIGIN = 'https://tony.aiello.io';
const WORKSHOP_HOST = 'tony.aiello.io';
const WORKSHOP_ACTION = 'workshop_inquiry';
const WORKSHOP_LIMIT = 32768;

function reply(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function fail(int $status, string $message): void {
    reply($status, ['ok' => false, 'message' => $message]);
}
function mailbox($value): bool {
    return is_string($value) && strlen($value) <= 254 && !preg_match('/[\r\n\x00]/', $value) && filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
}
function field(array $payload, string $name, int $max, bool $required = false): string {
    $input = $payload[$name] ?? '';
    if (!is_string($input) || strlen($input) > $max * 4 || preg_match('//u', $input) !== 1 ||
        preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $input)) {
        fail(422, 'Please check the form fields and try again.');
    }
    $value = trim($input);
    $len = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    if ($len > $max || ($required && $value === '')) fail(422, 'Please complete the required fields and check their lengths.');
    return $value;
}
function one_of(string $value, array $values): string {
    if (!in_array($value, $values, true)) fail(422, 'Please choose a valid workshop option.');
    return $value;
}

/* The hosting administrator installs this file one directory ABOVE the public document root.
 * Never commit its recipient, sender, Turnstile private secret or private state directory.
 * Missing configuration makes the endpoint unavailable; it never submits unsigned/unverified mail.
 */
$configFile = dirname(__DIR__) . '/workshop-inquiry-config.php';
if (!is_file($configFile) || !is_readable($configFile) || !function_exists('curl_init')) {
    fail(503, 'Workshop email inquiries are not available yet.');
}
$config = require $configFile;
$privateRoot = realpath(dirname(__DIR__));
$stateDir = is_array($config) && is_string($config['state_dir'] ?? null) ? realpath($config['state_dir']) : false;
$publicRoot = realpath(__DIR__);
if (!is_array($config) || ($config['enabled'] ?? false) !== true || !mailbox($config['recipient'] ?? null) || !mailbox($config['sender'] ?? null) ||
    !is_string($config['site_key'] ?? null) || strlen($config['site_key']) < 10 ||
    !is_string($config['secret_key'] ?? null) || strlen($config['secret_key']) < 20 ||
    $stateDir === false || $privateRoot === false || $publicRoot === false ||
    strpos($stateDir . DIRECTORY_SEPARATOR, $privateRoot . DIRECTORY_SEPARATOR) !== 0 ||
    strpos($stateDir . DIRECTORY_SEPARATOR, $publicRoot . DIRECTORY_SEPARATOR) === 0 ||
    !is_dir($stateDir) || !is_writable($stateDir)) {
    fail(503, 'Workshop email inquiries are not available yet.');
}

function calendarRead() {
    global $stateDir, $calendarLock, $calendarPath;
    $calendarPath = $stateDir . '/summer27.json';
    $calendarLock = fopen($calendarPath.'.lock','c');
    if (!$calendarLock || !flock($calendarLock, LOCK_EX)) fail(503,'Calendar unavailable.');
    $rows = file_exists($calendarPath) ? json_decode((string)file_get_contents($calendarPath),true) : [];
    if (!is_array($rows)) fail(503,'Calendar unavailable.');
    return array_filter($rows, static function($r){ return !$r['expires'] || $r['expires'] > time(); });
}
function calendarSave($rows) {
    global $calendarPath;
    $data = json_encode($rows, JSON_THROW_ON_ERROR);
    if (file_put_contents($calendarPath.'.tmp',$data) !== strlen($data) || !rename($calendarPath.'.tmp',$calendarPath)) fail(503,'Calendar unavailable.');
}
function schedule27($rows, $private=false) {
    global $config;
    $today = (new DateTimeImmutable('now',new DateTimeZone('America/Chicago')))->format('Y-m-d');
    $days = []; $starts = [];
    for ($i=0;$i<123;$i++) {
        $d = gmdate('Y-m-d',gmmktime(12,0,0,5,1+$i,2027));
        $days[$d] = $d > $today && $d >= ($config['summer_start'] ?? '9999') && $d <= ($config['summer_end'] ?? '0000') ? 'Open' : 'Unavailable';
    }
    foreach ($rows as $r) foreach ($r['days'] as $d) {
        if ($r['type'] !== 'block') $days[$d]='Booked';
        elseif ($days[$d] !== 'Unavailable' && $r['from'] < '17:00' && $r['to'] > '09:00')
            $days[$d] = $r['from'] <= '09:00' && $r['to'] >= '17:00' ? 'Unavailable' : 'Partial';
    }
    $keys = array_keys($days);
    foreach ($keys as $i=>$d) foreach (['Weekend retreat'=>3,'One-week program'=>5,'Two-week intensive'=>10] as $format=>$n) {
        if (gmdate('N',strtotime($d.' UTC')) != ($n===3 ? 5 : 1)) continue;
        $range = array_slice($keys,$i,min(5,$n));
        if ($n===10) $range=array_merge($range,array_slice($keys,$i+7,5));
        if (count($range)===$n && !array_diff($range,array_keys($days,'Open',true))) $starts[$format][$d]=$range;
    }
    if (!$private) foreach ($days as $day=>$state) if ($state!=='Open') $days[$day]='Reserved';
    return compact('days','starts');
}

session_name('__Host-workshop-inquiry');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
ini_set('session.use_strict_mode', '1');
if (!session_start()) fail(503, 'Workshop verification is unavailable.');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'GET') {
    if (empty($_SESSION['csrf']) || ($_SESSION['csrf_until'] ?? 0) < time()) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $_SESSION['csrf_until'] = time() + 1800;
    }
    $csrf = $_SESSION['csrf'];
    session_write_close();
    reply(200, ['calendar'=>schedule27(calendarRead()), 'ready' => true, 'siteKey' => $config['site_key'], 'csrf' => $csrf]);
}
if ($method !== 'POST') {
    header('Allow: GET, POST');
    fail(405, 'Method not allowed.');
}
if (($_SERVER['HTTP_ORIGIN'] ?? '') !== WORKSHOP_ORIGIN ||
    preg_match('/^application\/json(?:\s*;|$)/i', $_SERVER['CONTENT_TYPE'] ?? '') !== 1 ||
    (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > WORKSHOP_LIMIT) fail(403, 'Invalid inquiry request.');
$raw = file_get_contents('php://input', false, null, 0, WORKSHOP_LIMIT + 1);
if (!is_string($raw) || strlen($raw) > WORKSHOP_LIMIT) fail(413, 'Inquiry is too large.');
$payload = json_decode($raw, true, 12);
if (!is_array($payload) || !is_string($payload['csrf'] ?? null) ||
    !is_string($_SESSION['csrf'] ?? null) || ($_SESSION['csrf_until'] ?? 0) < time() ||
    !hash_equals($_SESSION['csrf'], $payload['csrf'])) fail(403, 'Your verification session expired. Please refresh the page.');
if (isset($payload['manage'])) {
    $key=$config['calendar_key'] ?? '';
    if (strlen($key)<32 || !is_string($payload['key'] ?? null) || !hash_equals($key,$payload['key'])) fail(403,'Calendar access denied.');
    $rows=calendarRead();
    $action=$payload['manage'];
    $id=field($payload,'id',32);
    if ($action==='block') {
        $days=array_keys(schedule27($rows)['days']);
        $a=array_search($payload['first']??null,$days,true);
        $b=array_search($payload['last']??null,$days,true);
        $from=field($payload,'from',5,true); $to=field($payload,'to',5,true);
        foreach ([$from,$to] as $t) if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$t)) fail(422,'Invalid time.');
        if ($a===false || $b===false || $a>$b || $from >= $to) fail(422,'Check date and time order.');
        $days=array_slice($days,$a,$b-$a+1);
        foreach ($rows as $r) if ($r['type']!=='block' && array_intersect($days,$r['days']) && $from<'17:00' && $to>'09:00') fail(409,'Overlaps a reservation.');
        $rows[bin2hex(random_bytes(8))]=compact('days','from','to')+['type'=>'block','expires'=>0];
    } elseif ($action==='release') unset($rows[$id]);
    elseif ($action==='confirm' && isset($rows[$id])) $rows[$id]['expires']=0;
    elseif ($action!=='list') fail(409,'Refresh the calendar.');
    calendarSave($rows);
    reply(200,['rows'=>$rows,'calendar'=>schedule27($rows,true)]);
}
if (($payload['website'] ?? '') !== '' || ($payload['consent'] ?? null) !== true) fail(422, 'Please complete the inquiry and consent field.');

/* Bound local state by a global attempt limit and a per-address limit. Do not trust client-supplied proxy headers.
 * If behind Cloudflare, configure origin/edge rate limiting for the endpoint as a further protection.
 * Store only keyed anonymous address hashes and timestamps, never customer data.
 */
$now = time();
$address = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$addressKey = hash_hmac('sha256', $address, $config['secret_key']);
$lock = fopen($stateDir . DIRECTORY_SEPARATOR . 'attempts.json', 'c+');
if (!$lock || !flock($lock, LOCK_EX)) fail(503, 'Workshop verification is temporarily unavailable.');
$state = json_decode(stream_get_contents($lock, 65536) ?: '[]', true);
if (!is_array($state)) $state = [];
$state = array_values(array_filter($state, static function ($item) use ($now) {
    return is_array($item) && is_int($item['at'] ?? null) && $item['at'] > $now - 900 && is_string($item['key'] ?? null);
}));
$perAddress = count(array_filter($state, static function ($item) use ($addressKey) { return $item['key'] === $addressKey; }));
if (count($state) >= 100 || $perAddress >= 15 || (int)($_SESSION['last_attempt'] ?? 0) + 3 > $now) {
    flock($lock, LOCK_UN); fclose($lock); fail(429, 'Too many attempts. Please wait and try again.');
}
$state[] = ['key' => $addressKey, 'at' => $now];
rewind($lock);
$written = ftruncate($lock, 0) && fwrite($lock, json_encode($state)) !== false && fflush($lock);
flock($lock, LOCK_UN); fclose($lock);
if (!$written) fail(503, 'Workshop verification is temporarily unavailable.');
$_SESSION['last_attempt'] = $now;

$name = field($payload, 'name', 120, true);
$contact = ($payload['kind'] ?? '') === 'contact';
$company = $contact ? '' : field($payload, 'company', 160, true);
$email = field($payload, 'email', 254, true);
if (!mailbox($email)) fail(422, 'Please enter a valid email address.');
$phone = field($payload, 'phone', 40);
$objectives = field($payload, 'objectives', 2400, true);
if (!$contact) {
$package = one_of(field($payload, 'package', 40, true), ['Weekend retreat','One-week program','Two-week intensive','Custom program','Not sure yet']);
$participants = field($payload, 'participants', 3, true);
if (!ctype_digit($participants) || (int)$participants < 1 || (int)$participants > 250) fail(422, 'Enter a participant count between 1 and 250.');
$delivery = one_of(field($payload, 'delivery', 40, true), ['On-site','Remote','Hybrid / discuss']);
$location = field($payload, 'location', 180);
$dates = field($payload, 'dates', 180);
$budget = one_of(field($payload, 'budget', 50), ['','$10,000–$24,999','$25,000–$34,999','$35,000–$64,999','$65,000–$99,999','$100,000+','Discuss during consultation']);
$topics = $payload['topics'] ?? [];
$allowedTopics = ['Applied AI & generative AI','AI workflow automation','Responsible AI use','Linux systems administration','Cloud computing','Cybersecurity fundamentals','Secure software development','Other / not sure'];
if (!is_array($topics) || count($topics) > count($allowedTopics)) fail(422, 'Please choose valid topics.');
foreach ($topics as $topic) if (!is_string($topic) || !in_array($topic, $allowedTopics, true)) fail(422, 'Please choose valid topics.');
$environment = field($payload, 'environment', 1600);
$requirements = field($payload, 'requirements', 1200);
}
$token = $payload['token'] ?? '';
if (!is_string($token) || strlen($token) < 10 || strlen($token) > 2048) fail(422, 'Please complete bot verification.');

$curl = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
curl_setopt_array($curl, [CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query(['secret' => $config['secret_key'], 'response' => $token]),
    CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8,
    CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2]);
$verified = curl_exec($curl);
$http = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
curl_close($curl);
$verification = is_string($verified) ? json_decode($verified, true) : null;
if ($http !== 200 || !is_array($verification) || ($verification['success'] ?? false) !== true ||
    ($verification['hostname'] ?? '') !== WORKSHOP_HOST || ($verification['action'] ?? '') !== WORKSHOP_ACTION) {
    fail(422, 'Bot verification could not be confirmed. Please try again.');
}

$reference = bin2hex(random_bytes(8));
$held=false;
if (!$contact && $dates!=='') {
    $rows=calendarRead();
    $range=schedule27($rows)['starts'][$package][$dates] ?? null;
    if (!$range) fail(409,'These dates are unavailable. Choose another start date.');
    $rows[$reference]=['days'=>$range,'type'=>$package,'expires'=>time()+86400];
    calendarSave($rows);
    $held=true;
    $dates=implode(', ',$range).' (24-hour hold, Central time)';
}
$body = $contact ? implode("\n", ['Portfolio contact', 'Reference: ' . $reference, 'Name: ' . $name, 'Email: ' . $email, 'Contact consent: Yes', '', $objectives]) : implode("\n", [
    'New Aiello IO corporate workshop inquiry', 'Reference: ' . $reference,
    'Name: ' . $name, 'Organization: ' . $company, 'Business email: ' . $email,
    'Phone: ' . $phone, 'Format: ' . $package, 'Participants: ' . $participants,
    'Delivery: ' . $delivery, 'Location/time zone: ' . $location,
    'Preferred dates: ' . $dates, 'Budget: ' . $budget,
    'Topics: ' . implode(', ', array_unique($topics)), '',
    'Objectives:', $objectives, '', 'Current skills and technical environment:', $environment,
    '', 'Other requirements:', $requirements, '', 'Contact consent: Yes',
    'Non-binding inquiry; no booking or payment was made.'
]);
$headers = ['From' => $config['sender'], 'Reply-To' => $email, 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8'];
/* Fixed recipient and From; user email is validated and appears only as Reply-To. */
$sent = mail($config['recipient'], ($contact ? 'Portfolio message ' : 'Aiello IO workshop inquiry ') . $reference, $body, $headers);
if (!$sent && $held) { unset($rows[$reference]); calendarSave($rows); }
if (!$sent) fail(503, 'Your email could not be accepted for delivery. Please try again later or contact me on LinkedIn.');
unset($_SESSION['csrf'], $_SESSION['csrf_until']);
session_write_close();
reply(200, ['ok' => true,'held'=>$held]);
