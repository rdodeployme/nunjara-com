<?php
// Non-contaminated soil declaration. Field names match the form on the previous nunjara.com.
// Replies with JSON: { ok, reference } or { ok: false, error }. The signature is attached as a PNG.
require __DIR__ . '/forms-lib.php';
nj_guard();
nj_require(['customer_company', 'waste_producer', 'transport_company', 'contact_name', 'contact_email', 'contact_phone', 'start_date', 'end_date',
    'address_street', 'address_suburb', 'address_state', 'address_postcode', 'current_land_use', 'historic_land_use', 'current_site_use', 'activity_generated',
    'quantity', 'unit_measure', 'inert_waste', 'waste_classification', 'demolition_works', 'potentially_contaminated', 'reportable_priority_waste',
    'contains_asbestos', 'signs_contamination', 'acid_sulphate_soil', 'agree_declaration', 'sig_full_name', 'sig_position', 'sig_date', 'sig_image']);
$email = nj_email('contact_email');

foreach (['reportable_priority_waste' => 'reportable priority waste', 'contains_asbestos' => 'asbestos', 'acid_sulphate_soil' => 'waste acid sulphate soil'] as $f => $label) {
    if (nj_field($f) !== 'No') nj_reply(422, ['ok' => false, 'error' => "We can't accept material containing $label"]);
}
$types = ['mat_fill_soil' => 'Fill Soil (Raw Soil)', 'mat_fill_rock' => 'Clean Fill Soil with Rock', 'mat_fill_veg' => 'Clean Fill Soil with Vegetation', 'mat_mixed_fill' => 'Mixed Fill (Soil with Inert Waste)', 'mat_mudstone' => 'Mudstone'];
$material = implode(', ', array_filter($types, fn($k) => nj_field($k) !== '', ARRAY_FILTER_USE_KEY));
if ($material === '') nj_reply(422, ['ok' => false, 'error' => 'Choose at least one material']);

$sig = is_string($_POST['sig_image']) ? $_POST['sig_image'] : '';
$png = strlen($sig) < 3000000 && preg_match('#^data:image/png;base64,([A-Za-z0-9+/=]+)$#', $sig, $m) ? base64_decode($m[1], true) : false;
if ($png === false || substr($png, 0, 8) !== "\x89PNG\r\n\x1a\n") nj_reply(422, ['ok' => false, 'error' => 'Signature missing']);

$ref = nj_reference('NJD');
$body = "Non-contaminated soil declaration $ref\n" . nj_lines([
    'Companies' => null,
    'Customer company' => nj_field('customer_company', 200), 'Waste producer' => nj_field('waste_producer', 200), 'Transport company' => nj_field('transport_company', 200),
    'Contact' => nj_field('contact_name', 200), 'Email' => $email, 'Phone' => nj_field('contact_phone', 50),
    'Job start' => nj_field('start_date', 20), 'Job end' => nj_field('end_date', 20),
    'Source site' => null,
    'Address' => nj_field('address_street', 200) . ', ' . nj_field('address_suburb', 100) . ' ' . nj_field('address_state', 10) . ' ' . nj_field('address_postcode', 10),
    'Current land use' => nj_field('current_land_use', 100), 'Historic land use' => nj_field('historic_land_use', 100),
    'Current site use' => nj_field('current_site_use', 300), 'Activity generating soil' => nj_field('activity_generated', 300),
    'Material' => null,
    'Type' => $material, 'Quantity' => nj_field('quantity', 30) . ' ' . nj_field('unit_measure', 20),
    'Solid inert waste' => nj_field('inert_waste', 300), 'Description' => nj_field('material_description', 2000),
    'Safety' => null,
    'Waste classification completed' => nj_field('waste_classification', 5), 'Demolition on site' => nj_field('demolition_works', 5),
    'Potentially contaminated' => nj_field('potentially_contaminated', 5), 'Reportable priority waste' => nj_field('reportable_priority_waste', 5),
    'Asbestos' => nj_field('contains_asbestos', 5), 'Signs of contamination' => nj_field('signs_contamination', 5), 'Waste acid sulphate soil' => nj_field('acid_sulphate_soil', 5),
    'Signature' => null,
    'Declaration agreed' => nj_field('agree_declaration', 5), 'Name' => nj_field('sig_full_name', 200), 'Position' => nj_field('sig_position', 200), 'Date' => nj_field('sig_date', 20),
]) . "\nSignature attached. Submitted " . date('D j M Y, g:ia') . ".\n";
if (!nj_mail('declarations', "Soil declaration $ref: " . nj_field('customer_company', 100), $body, $email, [['name' => "$ref-signature.png", 'type' => 'image/png', 'data' => $png]])) nj_reply(500, ['ok' => false, 'error' => 'Could not send']);
nj_reply(200, ['ok' => true, 'reference' => $ref]);
