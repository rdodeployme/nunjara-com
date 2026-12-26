<?php
// Builds the PDF copy of a soil declaration that is attached to the email. Not a page.
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'declaration-pdf.php') { http_response_code(404); exit; }
require_once __DIR__ . '/lib/fpdf/fpdf.php';

const NJ_TERMS = [
    'That the information provided in this declaration form is true and accurate to the best of my knowledge.',
    'That I am the waste producer or have been duly appointed by the waste producer to manage the waste described in this declaration form.',
    'That all waste deposited at Nunjara Recycling will come solely from the nominated address and specific stockpiles specified in this declaration form.',
    'I have assessed this soil and confirm it does not contain Reportable Priority Waste (RPW) as defined by the Environment Protection Regulations 2021 and Environment Protection Act 2017.',
    'That this material does not contain asbestos or asbestos-containing materials.',
    'That Nunjara Recycling maintains the right to reject any material deemed unsuitable, including loads at the weighbridge.',
    'The waste producer indemnifies Nunjara Recycling Pty Ltd against all costs incurred due to materials not meeting the definition of fill material (waste code N122) as per the Environment Protection Regulations 2021 and Environment Protection Act 2017.',
    'The indemnity includes but is not limited to costs for plant, machinery, disposal fees, labour, regulatory penalties and loss of income through site closures.',
];

class NjDeclarationPdf extends FPDF
{
    public string $ref = '';

    function Footer()
    {
        $this->SetY(-14);
        $this->SetFont('Helvetica', '', 8);
        $this->SetTextColor(110);
        $this->Cell(0, 5, $this->ref . '   Page ' . $this->PageNo() . ' of {nb}', 0, 0, 'R');
    }

    function heading(string $text): void
    {
        if ($this->GetY() > 250) $this->AddPage();
        $this->Ln(4);
        $this->SetFont('Helvetica', 'B', 11);
        $this->SetTextColor(0);
        $this->Cell(0, 7, nj_latin($text), 'B', 1);
        $this->Ln(1.5);
    }

    /** Question on the left, answer on the right, both free to wrap. */
    function row(string $label, string $value): void
    {
        $label = nj_latin($label);
        $value = nj_latin($value === '' ? '-' : $value);
        $this->SetFont('Helvetica', '', 9);
        if ($this->GetY() + 5 * ceil($this->GetStringWidth($label) / 80) > 272) $this->AddPage();
        $y = $this->GetY();
        $page = $this->PageNo();
        $this->SetTextColor(90);
        $this->MultiCell(88, 4.6, $label, 0, 'L');
        $end = $this->GetY();
        $this->SetXY(106, $y);
        $this->SetTextColor(0);
        $this->SetLeftMargin(106);
        $this->MultiCell(0, 4.6, $value, 0, 'L');
        $this->SetLeftMargin(16);
        // A long answer can run onto a new page; carry on from there
        $this->SetXY(16, ($this->PageNo() > $page ? $this->GetY() : max($end, $this->GetY())) + 1.4);
    }
}

function nj_latin(string $v): string
{
    $out = @iconv('UTF-8', 'windows-1252//TRANSLIT', $v);
    return $out === false ? preg_replace('/[^\x20-\x7E\n]/', '?', $v) : $out;
}

/** $sections: ['Heading' => ['Question' => 'Answer']]. $signature: raw PNG bytes. Returns raw PDF bytes. */
function nj_declaration_pdf(string $ref, array $sections, array $signer, string $signature): string
{
    $pdf = new NjDeclarationPdf('P', 'mm', 'A4');
    $pdf->ref = $ref;
    $pdf->AliasNbPages();
    $pdf->SetTitle("Soil declaration $ref");
    $pdf->SetMargins(16, 16, 16);
    $pdf->SetAutoPageBreak(true, 18);
    $pdf->AddPage();
    $pdf->SetFont('Helvetica', 'B', 16);
    $pdf->Cell(0, 8, 'Non-Contaminated Soil Declaration', 0, 1);
    $pdf->SetFont('Helvetica', '', 9);
    $pdf->SetTextColor(90);
    $pdf->Cell(0, 5, 'Nunjara Recycling Pty Ltd. Not Category C/D Reportable Priority Waste.', 0, 1);
    $pdf->Cell(0, 5, "Reference $ref. Submitted " . date('j F Y, g:ia') . '.', 0, 1);
    foreach ($sections as $heading => $rows) {
        $pdf->heading($heading);
        foreach ($rows as $label => $value) $pdf->row($label, $value);
    }
    $pdf->heading('Declaration');
    $pdf->SetFont('Helvetica', '', 9);
    foreach (NJ_TERMS as $i => $term) {
        $pdf->MultiCell(0, 4.6, ($i + 1) . '. ' . $term, 0, 'L');
        $pdf->Ln(1);
    }
    if ($pdf->GetY() > 205) $pdf->AddPage();
    $pdf->heading('Signature');
    foreach ($signer as $label => $value) $pdf->row($label, $value);
    $tmp = tempnam(sys_get_temp_dir(), 'njsig');
    try {
        file_put_contents($tmp, $signature);
        [$w, $h] = getimagesize($tmp);
        $scale = min(80 / $w, 35 / $h);
        $pdf->Image($tmp, 16, $pdf->GetY() + 2, $w * $scale, $h * $scale, 'PNG');
    } finally {
        unlink($tmp);
    }
    return $pdf->Output('S');
}
