# nunjara.com

Static six-page site with three PHP form handlers. No build step.

**Preview:** open `index.html`. Forms check themselves but send nothing.

**Going live (needs PHP hosting, as nunjara.com uses now)**
1. Confirm the inboxes in `forms-config.php`.
2. In all six pages, remove `data-preview="1"` from `<html>`, the `robots` line and the yellow `<div class="draft">` bar. The "To confirm" and "Stand-in footage" tags hide themselves once `data-preview` is gone, so settle each one first.
3. Upload everything, then send one test through each form.

**Home page films:** `tip-fill`, `tip-green`, `screen-soil` and `shred-green` in `assets/video` are generated stand-ins. To swap in real footage, replace `NAME.mp4` (1280 wide), `NAME-m.mp4` (854 wide) and the still `assets/img/NAME-1280.webp` / `NAME-800.webp`, then delete that film's `<span class="stand">`.
Material close-ups are generated illustrations. The truck photo and site map come from the December capability statement; the plant photos come from the current site.

`declaration-pdf.php` builds the PDF copy attached to each soil declaration email. It uses FPDF, kept in `lib/fpdf`.

## Location map

`assets/locator.svg` is drawn from Natural Earth data (public domain), with the Ring Road and the last leg to site traced approximately. Labels are HTML in `.lmap`, placed by `--x` / `--y` percentages. The same block is on `index.html` and `contact.html`; the drive times are text beside it.
