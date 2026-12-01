# Silversky catalog images — matched & renamed

These images have already been matched to specific products in `silversky-catalog-pricing.xlsx`
and renamed to exactly the value in each row's `image_filename` column — no further renaming
needed. Just drop this folder structure into the repo wherever the agent's product-image
convention expects it (per the implementation brief).

118 images covering 99 of 103 products. The 4 without a photo (no usable image existed in
the source catalogs): ST012 Barstool Orso Armchair, SAN014 Exhauster Truck, SAN015 Bowser,
SAN016 Transport of One Trailer Toilet.

## One image pool (Oct 2026)

All product photos live in the per-line folders here (`furniture/`, `av/`, `catering/`,
`sanitation/`). The 39 better OmniSpace photos that used to be swapped in at runtime from
`omnispace/` (via `data/omnispace-image-overrides.json`) were moved into these folders as the
products' primary `.webp` images; the photo each replaced was kept as `…-catalog-alt.jpg`.

## Files with "-alt", "-interior", or similar suffixes

Several products have more than one photo (e.g. `furniture-ch001-banquet-chairs.jpg` plus
`furniture-ch001-banquet-chairs-spandex-alt.jpg`). The plain filename (no suffix) is the
primary image referenced in the spreadsheet; the suffixed ones are extra photos you can wire
in as a gallery later, or just delete if you only want one image per product.

## Worth a quick visual double-check

Everything here was matched by page position + visual comparison against the catalog text,
not guessed — but a few are closer calls than others:

- `furniture-ch011-aria-chairs-green-alt-VERIFY.jpg` — this may actually be the Anabel Chair
  (CH018) rather than an Aria Chairs colour variant; both are teal/green velvet gold-frame
  chairs and it's genuinely ambiguous from the catalog layout. Compare it against
  `furniture-ch018-anabel-chair.jpg` and drop whichever one doesn't belong.
- `furniture-ch009-sled-chairs.jpg` / `furniture-ch010-webb-chairs.jpg` — matched by chair
  design convention (Sled = chrome sled-base stacking chair, Webb = black lattice "Masters"
  style chair) since the source catalog's image order didn't line up with reading order on
  that page. Worth a glance to confirm against your own product knowledge.
- `furniture-ch021-tolix-chair.jpg` and `furniture-ch008-brooke-chairs.jpg` — the source
  catalog's material fields look like they may have a copy-paste error (Tolix chairs listed
  as "leather and wood" instead of metal); this was already flagged in the spreadsheet notes.
