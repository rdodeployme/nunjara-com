<?php
// Non-contaminated soil declaration. Field names match the form on the previous nunjara.com.
// Replies with JSON: { ok, reference } or { ok: false, error }. A PDF copy and the signature are attached.
require __DIR__ . '/forms-lib.php';
require __DIR__ . '/declaration-pdf.php';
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
$sections = [
    'Waste details and company information' => [
        'Customer’s company' => nj_field('customer_company', 200),
        'Waste producer' => nj_field('waste_producer', 200),
        'Waste transport company' => nj_field('transport_company', 200),
        'Contact name' => nj_field('contact_name', 200),
        'Contact email' => $email,
        'Contact phone' => nj_field('contact_phone', 50),
        'Expected job start date' => nj_field('start_date', 20),
        'Expected job end date' => nj_field('end_date', 20),
        'Address of waste source' => nj_field('address_street', 200) . ', ' . nj_field('address_suburb', 100) . ' ' . nj_field('address_state', 10) . ' ' . nj_field('address_postcode', 10),
    ],
    'Land use and site information' => [
        'Current land use' => nj_field('current_land_use', 100),
        'Historic land use' => nj_field('historic_land_use', 100),
        'Current site use' => nj_field('current_site_use', 300),
        'Activity which generated the waste' => nj_field('activity_generated', 300),
    ],
    'Material details' => [
        'Material' => $material,
        'Estimated quantity' => nj_field('quantity', 30) . ' ' . nj_field('unit_measure', 20),
        'What solid inert waste is present in the material?' => nj_field('inert_waste', 300),
        'Description' => nj_field('material_description', 2000),
    ],
    // Wording matches the form: it is what the customer signed against
    'Contamination assessment' => [
        'Has a waste classification assessment been completed, or has the material been tested for contaminants?' => nj_field('waste_classification', 5),
        'Have there been any demolition works on site?' => nj_field('demolition_works', 5),
        'Is this material from a source that could potentially be considered contaminated?' => nj_field('potentially_contaminated', 5),
        'Does this material contain Reportable Priority Waste (Category A, B, C or D) as defined by the Environment Protection Regulations 2021 and Environment Protection Act 2017?' => nj_field('reportable_priority_waste', 5),
        'Does this material contain asbestos?' => nj_field('contains_asbestos', 5),
        'Does the material contain any signs of contamination such as staining or odour?' => nj_field('signs_contamination', 5),
        'Is this material classified as Waste Acid Sulphate Soil (WASS)?' => nj_field('acid_sulphate_soil', 5),
    ],
];
$signer = ['Full name' => nj_field('sig_full_name', 200), 'Position' => nj_field('sig_position', 200), 'Date' => nj_field('sig_date', 20), 'Understood and agreed' => 'Yes'];

$body = "Non-contaminated soil declaration $ref\n";
foreach ($sections + ['Signature' => $signer] as $heading => $rows) {
    $body .= "\n== $heading ==\n";
    foreach ($rows as $label => $value) $body .= rtrim($label, '?') . ': ' . ($value === '' ? '-' : $value) . "\n";
}
$body .= "\nPDF copy and signature attached. Submitted " . date('D j M Y, g:ia') . ".\n";

$files = [['name' => "$ref-signature.png", 'type' => 'image/png', 'data' => $png]];
try {
    array_unshift($files, ['name' => "$ref.pdf", 'type' => 'application/pdf', 'data' => nj_declaration_pdf($ref, $sections, $signer, $png)]);
} catch (Throwable $e) {
    // Never lose a signed declaration because the PDF failed: the email still has every answer
    error_log("Declaration PDF failed for $ref: " . $e->getMessage());
    $body = str_replace('PDF copy and signature attached.', 'Signature attached. The PDF copy could not be made.', $body);
}
if (!nj_mail('declarations', "Soil declaration $ref: " . nj_field('customer_company', 100), $body, $email, $files)) nj_reply(500, ['ok' => false, 'error' => 'Could not send']);
nj_reply(200, ['ok' => true, 'reference' => $ref]);
