<?php
// Nunjara Recycling form settings. Needs PHP hosting with mail() working, like the current nunjara.com.
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'forms-config.php') { http_response_code(404); exit; }
return [
    // TO CONFIRM before launch: who receives enquiries and load bookings
    'enquiries'    => 'richard@nunjara.com',
    'loads'        => 'richard@nunjara.com',
    // Same inbox the current site's declaration form uses
    'declarations' => 'reports@nunjara.com',
    // Must be a mailbox on nunjara.com, or mail may be treated as spam
    'from'         => 'no-reply@nunjara.com',
    'from_name'    => 'Nunjara Recycling website',
];
