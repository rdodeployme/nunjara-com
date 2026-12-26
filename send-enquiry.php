<?php
// Contact page enquiry. Replies with JSON: { ok, reference } or { ok: false, error }.
require __DIR__ . '/forms-lib.php';
nj_guard();
nj_require(['intent', 'first_name', 'last_name', 'company', 'phone', 'email', 'message']);
$email = nj_email('email');
$ref = nj_reference('NJE');
$body = "Website enquiry $ref\n\n" . nj_lines([
    'Needs' => nj_field('intent', 100),
    'Name' => nj_field('first_name', 100) . ' ' . nj_field('last_name', 100),
    'Company' => nj_field('company', 200),
    'Phone' => nj_field('phone', 50),
    'Email' => $email,
    'Quantity' => nj_field('quantity', 100),
    'Pickup or delivery' => nj_field('delivery', 100),
    'Details' => null,
]) . nj_field('message', 5000) . "\n";
if (!nj_mail('enquiries', "Enquiry $ref: " . nj_field('company', 100), $body, $email)) nj_reply(500, ['ok' => false, 'error' => 'Could not send']);
nj_reply(200, ['ok' => true, 'reference' => $ref]);
