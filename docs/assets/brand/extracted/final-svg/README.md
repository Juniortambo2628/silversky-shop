# Silversky logo SVGs — final, matched and renamed

Converted directly from the 8 vector PDF logo files (`Silversky_logo_1.pdf` and its 7
"copy" variants), matched against the brand guide's variant table.

| Repo filename | Source PDF | Description |
|---|---|---|
| logo-standard.svg | Silversky_logo_1.pdf | White bg, flat grey + blue wordmark — default |
| logo-blue-bg.svg | Silversky_logo_1_copy.pdf | Solid Silversky Blue bg, white wordmark |
| logo-chrome.svg | Silversky_logo_1_copy_2.pdf | White bg, chrome/metallic finish |
| logo-grey.svg | Silversky_logo_1_copy_3.pdf | White bg, muted chrome (closest to a flat fallback) |
| logo-chrome-alt.svg | Silversky_logo_1_copy_4.pdf | White bg, full chrome on both words |
| logo-white.svg | Silversky_logo_1_copy_5.pdf | Black bg, solid white wordmark |
| logo-chrome-dark.svg | Silversky_logo_1_copy_6.pdf | Black bg, chrome/metallic finish |
| logo-steel-blue.svg | Silversky_logo_1_copy_7.pdf | Black bg, muted steel-blue tones |

## One honest caveat

`logo-chrome.svg`, `logo-chrome-alt.svg`, `logo-chrome-dark.svg`, and `logo-steel-blue.svg`
are **not fully vector** — the metallic/chrome shine effect was built as a rasterized
gradient in the original design file, so those 4 SVGs contain embedded bitmap images inside
otherwise-vector text paths. This is normal for how chrome effects are usually made and the
embedded resolution is reasonable (~1000px wide) for on-screen use (headers, cards, nav bars),
but they'll look soft if scaled up very large (e.g. a full-width hero banner). The other 4
(`logo-standard`, `logo-blue-bg`, `logo-grey`, `logo-white`) are 100% vector and scale
perfectly at any size.

If you ever need a true full-vector chrome logo (large-format print, huge hero banners),
that would need to be rebuilt in the design tool with a vector gradient/mesh instead of a
rasterized shine — not something that can be recovered from these PDFs.
