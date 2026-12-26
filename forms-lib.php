<?php
// Shared helpers for the form handlers. Not a page.
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'forms-lib.php') { http_response_code(404); exit; }
date_default_timezone_set('Australia/Melbourne');

function nj_reply(int $status, array $body): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body);
    exit;
}

function nj_guard(): void {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') nj_reply(405, ['ok' => false, 'error' => 'Method not allowed']);
    // Honeypot: people never see this field. Pretend it worked.
    if (nj_field('website') !== '') nj_reply(200, ['ok' => true, 'reference' => 'OK']);
}

function nj_field(string $name, int $max = 2000): string {
    $v = $_POST[$name] ?? '';
    if (is_array($v)) $v = implode(', ', array_filter($v, 'is_string'));
    $v = trim(str_replace(["\r\n", "\r"], "\n", (string) $v));
    if (preg_match('//u', $v) !== 1) return '';
    return preg_match('/^.{0,' . min($max, 65000) . '}/us', $v, $m) ? $m[0] : '';
}

function nj_require(array $names): void {
    foreach ($names as $n) if (nj_field($n) === '') nj_reply(422, ['ok' => false, 'error' => "Missing required field: $n"]);
}

function nj_email(string $name): string {
    $v = nj_field($name, 200);
    if (!filter_var($v, FILTER_VALIDATE_EMAIL)) nj_reply(422, ['ok' => false, 'error' => 'Enter a valid email address']);
    return $v;
}

function nj_reference(string $prefix): string {
    return $prefix . '-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
}

function nj_header(string $v): string { return trim(preg_replace('/[\r\n]+/', ' ', $v)); }

function nj_lines(array $rows): string {
    $out = '';
    foreach ($rows as $label => $value) $out .= $value === null ? "\n== $label ==\n" : str_pad("$label:", 36) . ($value === '' ? '-' : $value) . "\n";
    return $out;
}

/** Send a plain-text email. $files: list of ['name', 'type', 'data' => raw bytes]. */
function nj_mail(string $inbox, string $subject, string $body, string $replyTo, array $files = []): bool {
    $cfg = require __DIR__ . '/forms-config.php';
    $b = 'nj_' . bin2hex(random_bytes(12));
    $headers = [
        'From: ' . nj_header($cfg['from_name']) . ' <' . nj_header($cfg['from']) . '>',
        'Reply-To: ' . nj_header($replyTo),
        'MIME-Version: 1.0',
        "Content-Type: multipart/mixed; boundary=\"$b\"",
    ];
    $msg = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body)) . "\r\n";
    foreach ($files as $f) {
        $msg .= "--$b\r\nContent-Type: {$f['type']}; name=\"{$f['name']}\"\r\nContent-Transfer-Encoding: base64\r\n"
              . "Content-Disposition: attachment; filename=\"{$f['name']}\"\r\n\r\n" . chunk_split(base64_encode($f['data'])) . "\r\n";
    }
    return mail(nj_header($cfg[$inbox]), '=?UTF-8?B?' . base64_encode(nj_header($subject)) . '?=', $msg . "--$b--", implode("\r\n", $headers));
}
