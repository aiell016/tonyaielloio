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


// Honor CF-Connecting-IP only on connections from published Cloudflare networks.
// https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6
function workshopAddress(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!filter_var($ip,FILTER_VALIDATE_IP)) return 'Unknown';
    $client = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
    if (!filter_var($client,FILTER_VALIDATE_IP)) return $ip;
    $peer = inet_pton($ip);
    foreach (explode(' ', '173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32') as $range) {
        [$network,$prefix] = explode('/',$range);
        $net = inet_pton($network);
        $bytes = intdiv((int)$prefix,8);
        $bits = (int)$prefix % 8;
        if (strlen($peer)!==strlen($net) || substr($peer,0,$bytes)!==substr($net,0,$bytes)) continue;
        if (!$bits || (ord($peer[$bytes]) >> (8-$bits)) === (ord($net[$bytes]) >> (8-$bits))) return $client;
    }
    return $ip;
}

function visitWrite(string $path, array $items): void {
    $json = json_encode($items, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
    if (file_put_contents($path.'.tmp',$json)!==strlen($json) || !rename($path.'.tmp',$path)) throw new RuntimeException();
}
function visitRead(string $path): array {
    if (!is_file($path)) return [];
    $data=json_decode((string)file_get_contents($path),true,10,JSON_THROW_ON_ERROR);
    if (!is_array($data)) throw new RuntimeException();
    return $data;
}
// Daily buckets stay outside public_html. No form data, session IDs or referrer paths.
function visitStore(string $root, string $action, array $payload=[]): array {
    $dir=$root.'/workshop-views';
    if (!is_dir($dir) && !mkdir($dir,0700) && !is_dir($dir)) throw new RuntimeException();
    $lock=fopen($dir.'/lock','c');
    if (!$lock || !flock($lock,LOCK_EX)) throw new RuntimeException();
    try {
        $now=time();
        $policy=$dir.'/policy.json';
        $settings=visitRead($policy);
        $days=(int)($settings['days'] ?? 0);
        if ($action==='retention') {
            $days=(int)one_of(field($payload,'days',3,true),['0','30','90','180','365']);
            visitWrite($policy,['days'=>$days]);
            $settings=[];
        }
        if ($days && ($settings['checked'] ?? 0)<=$now-3600) {
            $limit=$now-$days*86400;
            foreach (glob($dir.'/????????.json') as $file) {
                if (basename($file,'.json')>gmdate('Ymd',$limit)) continue;
                $records=visitRead($file);
                $kept=array_filter($records,static function($row) use ($limit) {
                    return $row['keep'] || $row['at']>$limit;
                });
                if (count($records)!==count($kept)) visitWrite($file,$kept);
            }
            visitWrite($policy,['days'=>$days,'checked'=>$now]);
        }
        if ($action==='record') {
            $day=gmdate('Ymd',$now);
            $file=$dir.'/'.$day.'.json';
            $records=visitRead($file);
            $host=substr($_SERVER['HTTP_X_WORKSHOP_SOURCE'] ?? '',0,253);
            $records[$day.'-'.bin2hex(random_bytes(10))]=[
                'at'=>$now,'ip'=>workshopAddress(),'keep'=>false,
                'ua'=>substr($_SERVER['HTTP_USER_AGENT'] ?? '',0,350),
                'source'=>filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME) ? $host : ''
            ];
            visitWrite($file,$records);
            return [];
        }
        if (in_array($action,['protect','unprotect','deleteVisit'],true)) {
            $id=field($payload,'id',29,true);
            if (!preg_match('/^[0-9]{8}-[a-f0-9]{20}$/D',$id)) fail(422,'Invalid visit.');
            $file=$dir.'/'.substr($id,0,8).'.json';
            $records=visitRead($file);
            if (!isset($records[$id])) fail(409,'Visit already removed. Refresh the log.');
            if ($action==='deleteVisit') unset($records[$id]);
            else $records[$id]['keep']=$action==='protect';
            visitWrite($file,$records);
        }
        // Bind confirmation to the precise set of workshop visits across all pages.
        $files=glob($dir.'/????????.json');
        if ($files===false) throw new RuntimeException();
        $total=0;
        $hash=hash_init('sha256');
        foreach ($files as $file) {
            if (!preg_match('/^[0-9]{8}\.json$/D',basename($file)) || is_link($file)) continue;
            $records=visitRead($file);
            $total+=count($records);
            hash_update($hash,json_encode(array_keys($records),JSON_THROW_ON_ERROR));
        }
        $snapshot=hash_final($hash);
        if ($action==='clearVisits') {
            if (!$total || ($payload['snapshot']??null)!==$snapshot || ($payload['confirm']??null)!==true)
                fail(409,'Visitor log changed. Reload the log and confirm the new count.');
            foreach ($files as $file) {
                if (preg_match('/^[0-9]{8}\.json$/D',basename($file)) && !is_link($file) && !unlink($file))
                    throw new RuntimeException();
            }
            return ['visits'=>[],'total'=>0,'page'=>0,'days'=>$days,'more'=>false,'removed'=>$total];
        }
        $page=max(0,min(1000000,(int)($payload['page'] ?? 0)));
        $offset=$page*30;
        $result=[];
        foreach (array_reverse(glob($dir.'/????????.json')) as $file) {
            $records=visitRead($file);
            if ($offset>=count($records)) { $offset-=count($records); continue; }
            $result+=array_slice(array_reverse($records,true),$offset,31-count($result),true);
            $offset=0;
            if (count($result)>30) break;
        }
        return ['total'=>$total,'snapshot'=>$snapshot,'days'=>$days,'page'=>$page,'more'=>count($result)>30,'visits'=>array_slice($result,0,30,true)];
    } finally {
        fclose($lock);
    }
}

function blockColor($value): string {
    if (!is_string($value) || ($value!=='' && !preg_match('/^#[0-9a-fA-F]{6}$/D',$value))) {
        fail(422,'Choose a valid block color.');
    }
    return strtolower($value);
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
function calendarBlockSnapshot(array $rows): ?string {
    $blocks=array_filter($rows,static function($row){ return $row['type']==='block'; });
    return $blocks ? hash('sha256',json_encode($blocks,JSON_THROW_ON_ERROR)) : null;
}
function resetCalendarBlocks(array $rows, array $payload): ?array {
    // Only remove the manual blocks the owner reviewed. Keep current holds and bookings by ID.
    $snapshot=calendarBlockSnapshot($rows);
    if ($snapshot===null || ($payload['confirm']??null)!==true || ($payload['snapshot']??null)!==$snapshot) return null;
    return array_filter($rows,static function($row){ return $row['type']!=='block'; });
}
function workshopFormats(): array {
    // Duration in days and allowed start days (ISO Monday = 1).
    return [
        'One-day workshop'=>[1,[1,2,3,4,5,6,7]],
        'Three-day workshop'=>[3,[1,2,3]],
        'Weekend retreat'=>[3,[5]],
        'One-week program'=>[5,[1]]
    ];
}
function schedule27($rows, $private=false) {
    $today = (new DateTimeImmutable('now',new DateTimeZone('America/Chicago')))->format('Y-m-d');
    $days = []; $starts = [];
    for ($i=0;$i<123;$i++) {
        $d = gmdate('Y-m-d',gmmktime(12,0,0,5,1+$i,2027));
        $days[$d] = $d > $today && $d >= '2027-05-21' && $d <= '2027-08-22' ? 'Open' : 'Unavailable';
    }
    foreach ($rows as $r) foreach ($r['days'] as $d) {
        if ($r['type'] !== 'block') $days[$d]='Booked';
        elseif ($days[$d] !== 'Unavailable' && $r['from'] < '17:00' && $r['to'] > '09:00')
            $days[$d] = $r['from'] <= '09:00' && $r['to'] >= '17:00' ? 'Unavailable' : 'Partial';
    }
    $keys = array_keys($days);
    $open=array_keys($days,'Open',true);
    $formats=workshopFormats();
    foreach ($keys as $i=>$d) {
        if ($days[$d]!=='Open') continue;
        $weekday=(int)gmdate('N',strtotime($d.' UTC'));
        foreach ($formats as $format=>[$n,$allowed]) {
            if (!in_array($weekday,$allowed,true)) continue;
            $range=array_slice($keys,$i,$n);
            if (count($range)===$n && !array_diff($range,$open)) $starts[$format][$d]=$range;
        }
    }
    if (!$private) foreach ($days as $day=>$state) if ($state!=='Open') $days[$day]='Reserved';
    return compact('days','starts');
}

function verifyChallenge(array $payload, array $config, string $action): void {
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
        ($verification['hostname'] ?? '') !== WORKSHOP_HOST || ($verification['action'] ?? '') !== $action) {
        fail(422, 'Bot verification could not be confirmed. Please try again.');
    }
}

function requestCalendarCode(array $payload, array $config, string $stateDir): void {
    verifyChallenge($payload,$config,'calendar_login');
    // One fixed destination. Limit sends across browsers as well as per session.
    $stream = fopen($stateDir.'/calendar-mail.json','c+');
    if (!$stream || !flock($stream, LOCK_EX)) fail(503,'Sign-in unavailable.');
    $now = time();
    $sent = json_decode(stream_get_contents($stream,2048) ?: '[]',true);
    if (!is_array($sent)) fail(503,'Sign-in unavailable.');
    $sent = array_values(array_filter($sent, static function($at) use ($now) {
        return is_int($at) && $at > $now-3600;
    }));
    if (count($sent)>=6 || ($sent && end($sent)>$now-60)) fail(429,'Please wait before requesting another code. Up to six codes per hour are available.');
    $sent[] = $now;
    $json = json_encode($sent,JSON_THROW_ON_ERROR);
    rewind($stream);
    if (!ftruncate($stream,0) || fwrite($stream,$json)!==strlen($json) || !fflush($stream)) fail(503,'Sign-in unavailable.');
    fclose($stream);
    $code = (string)random_int(10000000,99999999);
    $message = "Your Aiello IO workshop calendar code is ".$code.".\n\nIt expires in 10 minutes. Enter it only in the browser where you requested it at tony.aiello.io. If you did not request this, ignore this email. Never share the code.";
    if (!mail($config['recipient'],'Workshop calendar sign-in code',$message,['From'=>$config['sender']])) fail(503,'Unable to send a code right now.');
    $_SESSION['owner_challenge'] = ['hash'=>password_hash($code,PASSWORD_DEFAULT),'expires'=>$now+600,'tries'=>5];
    reply(200,['ok'=>true]);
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
    $recorded=null;
    if (($_SERVER['HTTP_X_WORKSHOP_VIEW'] ?? '')==='1' && ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin')==='same-origin') {
        try { visitStore($stateDir,'record'); $recorded=true; }
        catch (Throwable $e) { $recorded=false; error_log('Workshop page view storage unavailable.'); }
    }
    reply(200, ['recorded'=>$recorded,'calendar'=>schedule27(calendarRead()), 'ready' => true, 'siteKey' => $config['site_key'], 'csrf' => $csrf]);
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
    $action=field($payload,'manage',16,true);
    if ($action==='send') requestCalendarCode($payload,$config,$stateDir);
    if ($action==='logout') {
        $_SESSION=[];
        session_destroy();
        reply(200,['ok'=>true]);
    }
    if ($action==='verify') {
        $check=$_SESSION['owner_challenge'] ?? [];
        if (($check['expires'] ?? 0)<=time() || ($check['tries'] ?? 0)<1) {
            unset($_SESSION['owner_challenge']);
            fail(403,'Request a new sign-in code.');
        }
        --$_SESSION['owner_challenge']['tries'];
        $code=field($payload,'code',8,true);
        if (!password_verify($code,$check['hash'])) fail(403,'Invalid code. Try again or request a new code.');
        unset($_SESSION['owner_challenge']);
        if (!session_regenerate_id(true)) fail(503,'Please sign in again.');
        $_SESSION['calendar_until']=time()+1800;
        unset($_SESSION['csrf'],$_SESSION['csrf_until']);
        $action='list';
    }
    if (($_SESSION['calendar_until'] ?? 0)<=time()) fail(401,'Sign in to manage the calendar.');
    if (in_array($action,['visits','retention','protect','unprotect','deleteVisit','clearVisits'],true)) {
        try { reply(200,visitStore($stateDir,$action,$payload)); }
        catch (Throwable $e) { fail(503,'Unable to access visitor log.'); }
    }
    $rows=calendarRead();
    $id=field($payload,'id',32);
    if ($action==='resetCalendar') {
        $rows=resetCalendarBlocks($rows,$payload);
        if ($rows===null) fail(409,'Calendar blocks changed. Refresh the calendar and review the blocks before resetting.');
    } elseif ($action==='saveDays') {
        // Validate the entire batch under calendarRead's lock before writing.
        $changes=$payload['changes']??null;
        if (!is_array($changes) || !$changes || count($changes)>94) fail(422,'Select workshop dates.');
        $colors=$payload['colors']??[];
        if (!is_array($colors)) fail(422,'Check the selected colors.');
        foreach ($colors as $day=>$value) {
            if (($changes[$day]??null)!=='block') fail(422,'Colors apply only to new blocks.');
            $colors[$day]=blockColor($value);
        }
        $eligible=schedule27([])['days'];
        $current=schedule27($rows,true)['days'];
        foreach ($changes as $day=>$target) {
            if (($eligible[$day]??null)!=='Open' || !is_string($target)) fail(422,'Invalid workshop date.');
            if ($target==='block') {
                if ($current[$day]!=='Open') fail(409,'Availability changed. Refresh the calendar and select dates again.');
                $rows[bin2hex(random_bytes(8))]=['days'=>[$day],'from'=>'09:00','to'=>'17:00','type'=>'block','expires'=>0,'color'=>$colors[$day]??''];
                continue;
            }
            // Reopen only the exact full-day block the administrator saw.
            $row=$rows[$target]??null;
            if (!$row || $row['type']!=='block' || $row['from']!=='09:00' || $row['to']!=='17:00'
                || !in_array($day,$row['days'],true)) fail(409,'Block changed. Refresh the calendar.');
            $remaining=array_values(array_diff($row['days'],[$day]));
            if ($remaining) $rows[$target]['days']=$remaining;
            else unset($rows[$target]);
        }
        $after=schedule27($rows,true)['days'];
        foreach ($changes as $day=>$target) {
            if ($target!=='block' && $after[$day]!=='Open') fail(409,'Another reservation or block covers this date. Refresh the calendar.');
        }
    } elseif ($action==='block') {
        $days=array_keys(schedule27($rows)['days']);
        $a=array_search($payload['first']??null,$days,true);
        $b=array_search($payload['last']??null,$days,true);
        $from=field($payload,'from',5,true); $to=field($payload,'to',5,true);
        foreach ([$from,$to] as $t) if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$t)) fail(422,'Invalid time.');
        if ($a===false || $b===false || $days[$a]<'2027-05-21' || $days[$b]>'2027-08-22' || $a>$b || $from >= $to) fail(422,'Check date and time order.');
        $days=array_slice($days,$a,$b-$a+1);
        foreach ($rows as $r) if ($r['type']!=='block' && array_intersect($days,$r['days']) && $from<'17:00' && $to>'09:00') fail(409,'Overlaps a reservation.');
        $color=blockColor($payload['color']??'');
        $rows[bin2hex(random_bytes(8))]=compact('days','from','to','color')+['type'=>'block','expires'=>0];
    } elseif ($action==='release' && isset($rows[$id])) unset($rows[$id]);
    elseif ($action==='confirm' && isset($rows[$id]) && $rows[$id]['expires']>0) $rows[$id]['expires']=0;
    elseif ($action!=='list') fail(409,'Refresh the calendar.');
    if ($action!=='list') calendarSave($rows);
    reply(200,['until'=>$_SESSION['calendar_until'],'rows'=>$rows,'calendar'=>schedule27($rows,true),
        'resetSnapshot'=>calendarBlockSnapshot($rows)]);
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
$package = one_of(field($payload, 'package', 40, true), array_merge(array_keys(workshopFormats()),['Custom program','Not sure yet']));
$participants = field($payload, 'participants', 3, true);
if (!ctype_digit($participants) || (int)$participants < 1 || (int)$participants > 250) fail(422, 'Enter a participant count between 1 and 250.');
$delivery = one_of(field($payload, 'delivery', 40, true), ['On-site','Remote','Hybrid / discuss']);
$location = field($payload, 'location', 180);
$dates = field($payload, 'dates', 180);
$budget = one_of(field($payload, 'budget', 50), ['','$5,000–$9,999','$10,000–$24,999','$25,000–$34,999','$35,000–$64,999','$65,000–$99,999','$100,000+','Discuss during consultation']);
$topics = $payload['topics'] ?? [];
$allowedTopics = ['Generative AI','Introduction to AI tools','Cloud Systems Engineering and Cloud Computing','Cybersecurity fundamentals','Software development with AI tools','Other / not sure'];
if (!is_array($topics) || count($topics) > count($allowedTopics)) fail(422, 'Please choose valid topics.');
foreach ($topics as $topic) if (!is_string($topic) || !in_array($topic, $allowedTopics, true)) fail(422, 'Please choose valid topics.');
$environment = field($payload, 'environment', 1600);
$requirements = field($payload, 'requirements', 1200);
}
verifyChallenge($payload,$config,WORKSHOP_ACTION);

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
    $held ? 'Approve or release this hold at https://tony.aiello.io/workshop-request/?manage=1#manage' : 'Non-binding inquiry; no booking or payment was made.'
]);
$headers = ['From' => $config['sender'], 'Reply-To' => $email, 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8'];
/* Fixed recipient and From; user email is validated and appears only as Reply-To. */
$sent = mail($config['recipient'], ($contact ? 'Portfolio message ' : 'Aiello IO workshop inquiry ') . $reference, $body, $headers);
if (!$sent && $held) { unset($rows[$reference]); calendarSave($rows); }
if (!$sent) fail(503, 'Your email could not be accepted for delivery. Please try again later or contact me on LinkedIn.');
unset($_SESSION['csrf'], $_SESSION['csrf_until']);
session_write_close();
reply(200, ['ok' => true,'held'=>$held]);
