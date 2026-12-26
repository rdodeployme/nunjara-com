<?php
// Load booking request (green waste, timber, masonry). Replies with JSON: { ok, reference } or { ok: false, error }.
require __DIR__ . '/forms-lib.php';
nj_guard();
nj_require(['materials', 'company', 'contact_name', 'phone', 'email', 'source_address', 'quantity', 'vehicle', 'preferred_date', 'preferred_time', 'confirm_clean']);
$email = nj_email('email');
$ref = nj_reference('NJL');
$body = "Load booking request $ref\n\n" . nj_lines([
    'Material' => nj_field('materials', 200),
    'Quantity' => nj_field('quantity', 100),
    'Vehicle' => nj_field('vehicle', 100),
    'From' => nj_field('source_address', 300),
    'Preferred day' => nj_field('preferred_date', 20),
    'Preferred time' => nj_field('preferred_time', 50),
    'Company' => nj_field('company', 200),
    'Contact' => nj_field('contact_name', 200),
    'Phone' => nj_field('phone', 50),
    'Email' => $email,
    'Confirmed sorted and clean' => nj_field('confirm_clean', 5),
    'Notes' => null,
]) . nj_field('notes', 5000) . "\n";
if (!nj_mail('loads', "Load booking $ref: " . nj_field('company', 100), $body, $email)) nj_reply(500, ['ok' => false, 'error' => 'Could not send']);
nj_reply(200, ['ok' => true, 'reference' => $ref]);
