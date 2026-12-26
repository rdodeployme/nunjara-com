# nunjara.com

Static six-page site with three PHP form handlers. No build step.

**Preview:** open `index.html`. Forms check themselves but send nothing.

**Going live (needs PHP hosting, as nunjara.com uses now)**
1. Confirm the inboxes in `forms-config.php`.
2. In all six pages, remove `data-preview="1"` from `<html>`, the `robots` line and the yellow `<div class="draft">` bar.
3. Upload everything, then send one test through each form.

The opening sequence is the image set in `assets/seq` (`d` desktop, `m` phone). Scrolling picks the frame.
Material close-ups and the opening sequence are generated illustrations. The truck photo and site map come from the December capability statement; the plant photos come from the current site.

`declaration-pdf.php` builds the PDF copy attached to each soil declaration email. It uses FPDF, kept in `lib/fpdf`.
