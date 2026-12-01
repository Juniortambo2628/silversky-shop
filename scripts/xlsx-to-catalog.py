#!/usr/bin/env python3
"""
Convert silversky-catalog-pricing.xlsx into data/catalog.json
Reads the spreadsheet, maps to the existing catalog schema, and writes catalog.json.
"""

import json
import openpyxl
import os
import re

XLSX_PATH = os.path.join(os.path.dirname(__file__), '..', 'docs', 'silversky-catalog-pricing.xlsx')
OUTPUT_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'catalog.json')
IMAGES_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'images', 'products')

# Category definitions: id -> {name, icon}
CATEGORIES = [
    # Furniture
    {"id": "furniture-chairs", "name": "Chairs", "icon": "\U0001f391"},
    {"id": "furniture-chairs-executive", "name": "Executive Chairs", "icon": "\U0001f391"},
    {"id": "furniture-chairs-bridal", "name": "Bridal Chairs", "icon": "\U0001f391"},
    {"id": "furniture-sofas", "name": "Sofas & Armchairs", "icon": "\U0001f6cb\ufe0f"},
    {"id": "furniture-sofas-bridal", "name": "Bridal Sofas", "icon": "\U0001f6cb\ufe0f"},
    {"id": "furniture-stools", "name": "Barstools", "icon": "\U0001f391"},
    {"id": "furniture-tables", "name": "Tables", "icon": "\U0001f391"},
    {"id": "furniture-tables-bar", "name": "Bar Tables", "icon": "\U0001f391"},
    {"id": "furniture-tables-high", "name": "High Tables", "icon": "\U0001f391"},
    {"id": "furniture-tables-bridal", "name": "Bridal Tables", "icon": "\U0001f391"},
    {"id": "furniture-outdoor", "name": "Outdoor Furniture", "icon": "\U0001f33f"},
    # Catering
    {"id": "catering-general", "name": "Catering Services", "icon": "\U0001f37d\ufe0f"},
    {"id": "catering-vip", "name": "VIP Catering", "icon": "\U0001f37d\ufe0f"},
    {"id": "catering-beverage", "name": "Beverages", "icon": "\u2615"},
    {"id": "catering-roasters", "name": "Roasters", "icon": "\U0001f37d\ufe0f"},
    {"id": "catering-banquet", "name": "Banquet Set Up", "icon": "\U0001f37d\ufe0f"},
    # Sanitation
    {"id": "sanitation-trailers", "name": "Toilet Trailers", "icon": "\U0001f6be"},
    {"id": "sanitation-portable", "name": "Portable Toilets", "icon": "\U0001f6be"},
    {"id": "sanitation-showers", "name": "Shower Trailers", "icon": "\U0001f6bf"},
    {"id": "sanitation-handwash", "name": "Handwash Stations", "icon": "\U0001f6bf"},
    {"id": "sanitation-equipment", "name": "Equipment", "icon": "\U0001f6be"},
    {"id": "sanitation-transport", "name": "Transport", "icon": "\U0001f69a"},
    # AV
    {"id": "av-audio", "name": "Audio Systems", "icon": "\U0001f3a4"},
    {"id": "av-staging", "name": "Stages & Trussing", "icon": "\U0001f3a4"},
    {"id": "av-screens", "name": "LED Screens", "icon": "\U0001f4fa"},
    {"id": "av-lighting", "name": "Lighting Systems", "icon": "\U0001f4a1"},
    {"id": "av-broadcast", "name": "Broadcasting", "icon": "\U0001f4fa"},
    {"id": "av-production", "name": "Video Production", "icon": "\U0001f3ac"},
    {"id": "av-crowd-control", "name": "Crowd Control", "icon": "\U0001f6a7"},
    {"id": "av-power", "name": "Power & Generators", "icon": "\u26a1"},
]


def parse_colors(colors_str):
    """Parse comma-separated color string into [{id, name}] array."""
    if not colors_str or not colors_str.strip():
        return [{"id": "01", "name": "Standard"}]
    colors = [c.strip() for c in str(colors_str).split(',') if c.strip()]
    if not colors:
        return [{"id": "01", "name": "Standard"}]
    return [
        {"id": str(i+1).zfill(2), "name": name}
        for i, name in enumerate(colors)
    ]


def build_image_lookup():
    """Build a lookup of image files available in public/images/products/."""
    lookup = {}
    if not os.path.isdir(IMAGES_DIR):
        return lookup
    for root, dirs, files in os.walk(IMAGES_DIR):
        for f in files:
            if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                stem = os.path.splitext(f)[0].upper()
                lookup[stem] = os.path.relpath(os.path.join(root, f), IMAGES_DIR).replace('\\', '/')
    return lookup


def find_image(code, image_filename, image_lookup):
    """Find the web path for a product code's image.

    image_lookup values are relative to public/images/products (e.g.
    'furniture/furniture-ch001-...jpg'), so the served URL is prefixed with
    /images/products to match where the files actually live under the web root.
    """
    web_prefix = '/images/products/'
    if image_filename:
        stem = os.path.splitext(image_filename)[0].upper()
        if stem in image_lookup:
            return web_prefix + image_lookup[stem]
    code_upper = code.upper()
    if code_upper in image_lookup:
        return web_prefix + image_lookup[code_upper]
    return None


def main():
    wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
    ws = wb['Catalog']

    image_lookup = build_image_lookup()
    products = []
    seen_ids = set()

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        if row[0] is None:
            continue

        category = row[0]       # e.g. "furniture"
        subcategory = row[1]    # e.g. "chairs"
        code = str(row[2]).strip() if row[2] else ''
        name = str(row[3]).strip() if row[3] else ''
        price_kes = row[4]      # numeric or None
        price_display = str(row[5]).strip() if row[5] else ''
        is_poa_str = str(row[6]).strip().upper() if row[6] else 'FALSE'
        unit = str(row[7]).strip() if row[7] else 'per event'
        capacity_note = str(row[8]).strip() if row[8] else None
        dimensions = str(row[9]).strip() if row[9] else ''
        colors_variants = str(row[10]).strip() if row[10] else ''
        material = str(row[11]).strip() if row[11] else None
        description = str(row[12]).strip() if row[12] else None
        image_filename = str(row[13]).strip() if row[13] else None
        notes = str(row[15]).strip() if row[15] else None

        # Build category_id
        category_id = f"{category}-{subcategory}"
        # Normalize: remove double prefixes like "furniture-furniture-..."
        if category_id.startswith(f"{category}-{category}-"):
            category_id = f"{category}-{subcategory[len(category)+1:]}"

        # Price
        is_poa = is_poa_str == 'TRUE'
        price = float(price_kes) if price_kes is not None and not is_poa else 0

        # If price_kes is present and not POA, use KSh display
        if price_kes is not None and not is_poa:
            price_display = f"KSh {int(price_kes):,}"
        elif is_poa:
            price_display = "POA"
            price = 0

        # Colors
        colors = parse_colors(colors_variants)

        # Image
        image_path = find_image(code, image_filename, image_lookup)

        # Product ID (use code as-is, ensure uniqueness)
        prod_id = code
        if prod_id in seen_ids:
            prod_id = f"{code}-{len(seen_ids)}"
        seen_ids.add(prod_id)

        product = {
            "id": prod_id,
            "code": code,
            "name": name.upper(),
            "category_id": category_id,
            "colors": colors,
            "dimensions": dimensions if dimensions else "",
            "price": price,
            "price_display": price_display,
            "description": description if description else "",
            "unit": unit,
            "is_poa": is_poa,
            "currency": "KES",
            "capacity_note": capacity_note,
            "material": material,
        }

        if image_path:
            product["image"] = image_path

        if notes:
            product["notes"] = notes

        products.append(product)

    catalog = {
        "CATEGORIES": CATEGORIES,
        "PRODUCTS": products,
    }

    with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(catalog, f, indent=4, ensure_ascii=False)

    # Summary
    cat_counts = {}
    poa_count = 0
    for p in products:
        cat_id = p['category_id'].split('-')[0]
        cat_counts[cat_id] = cat_counts.get(cat_id, 0) + 1
        if p['is_poa']:
            poa_count += 1

    print(f"Wrote {len(products)} products to catalog.json")
    print(f"  POA items: {poa_count}")
    print(f"  Priced items: {len(products) - poa_count}")
    for cat, count in sorted(cat_counts.items()):
        print(f"  {cat}: {count}")


if __name__ == '__main__':
    main()
