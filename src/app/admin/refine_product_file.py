import csv, io, json, re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from collections import Counter
from google.colab import files

uploaded = files.upload()
source_name = next(iter(uploaded))
source_text = uploaded[source_name].decode("utf-8-sig", errors="replace")

reader = csv.DictReader(io.StringIO(source_text))
source_rows = list(reader)

HEADERS = [
    "name", "description", "price", "compare at price", "category",
    "brand", "sku", "stock", "images", "tags", "sizes", "colors", "fabric"
]

def clean(value):
    value = "" if value is None else str(value).strip()
    value = re.sub(
        r"(?i)\btehzeeb\s*libas\b|\btehzeeblibas\b",
        "Sawera Collection", value
    )
    value = re.sub(r"[ \t]{2,}", " ", value)
    return value.strip()

def number(value):
    value = str(value or "").replace(",", "").strip()
    try:
        n = Decimal(value)
        return n if n.is_finite() and n > 0 else None
    except (InvalidOperation, ValueError):
        return None

def rounded(value):
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

def variants(row):
    try:
        data = json.loads(row.get("variants") or "[]")
        return data if isinstance(data, list) else []
    except Exception:
        return []

def get_original(row, sale):
    # Use an actual higher original/list price where available.
    for field in ("original_price", "list_price"):
        value = number(row.get(field))
        if value is not None and value > sale:
            return value

    # Otherwise inspect the variant matching this product's SKU first.
    sku = str(row.get("sku") or "").strip()
    vs = variants(row)
    vs.sort(key=lambda v: 0 if str(v.get("variant_sku") or "").strip() == sku else 1)

    for variant in vs:
        value = number(variant.get("variant_original_price"))
        if value is not None and value > sale:
            return value

    return None

def split_values(value):
    parts = re.split(r"\s*\|\s*|\s*,\s*", str(value or "").strip())
    result, seen = [], set()
    for part in parts:
        part = clean(part).strip(" ,;|")
        if part and part.casefold() not in seen:
            seen.add(part.casefold())
            result.append(part)
    return result

def get_color(row):
    colors = split_values(row.get("colors"))
    if colors:
        return " | ".join(colors)

    desc = str(row.get("description") or "")
    match = re.search(
        r"(?is)\bcolor\s*:\s*(.*?)(?=\s*(?:\||\n)\s*"
        r"(?:price includes|fabric detail|shipping time|disclaimer)\b)",
        desc
    )
    if not match:
        match = re.search(r"(?i)\bcolor\s*:\s*([^|\n]+)", desc)
    return clean(match.group(1)).strip(" ,;|.") if match else ""

def get_sizes(row):
    sizes = split_values(row.get("sizes"))
    if not sizes:
        sizes = [
            str(v.get("variant_size") or "").strip()
            for v in variants(row)
            if str(v.get("variant_size") or "").strip()
        ]

    order = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"]
    sizes = list(dict.fromkeys(s.upper() for s in sizes if s))
    sizes.sort(key=lambda x: order.index(x) if x in order else 999)
    return "|".join(sizes)

def get_images(row):
    candidates = []
    for field in ("main_image", "all_images", "additional_images", "image_url"):
        candidates.extend(split_values(row.get(field)))

    result, seen = [], set()
    for url in candidates:
        url = url.strip()
        low = url.casefold()
        if (
            url.startswith("https://")
            and "tehzeeblibas" not in low
            and "tehzeeb libas" not in low
            and low not in seen
        ):
            seen.add(low)
            result.append(url)
    return "|".join(result)

output_rows = []
missing_prices = []
missing_images = []
price_methods = Counter()

for csv_line, row in enumerate(source_rows, start=2):
    sale = number(row.get("sale_price")) or number(row.get("price"))
    if sale is None:
        new_sale = None
        new_original = None
        missing_prices.append(csv_line)
    else:
        # Sale price: add Rs. 1,500 once.
        new_sale = Decimal(rounded(sale + Decimal("1500")))
        original = get_original(row, sale)

        if original is not None:
            # Genuine original price: add Rs. 3,000.
            new_original = Decimal(rounded(original + Decimal("3000")))
            price_methods["original price adjusted"] += 1
        else:
            # If original price is unavailable, double the NEW sale price.
            new_original = new_sale * 2
            price_methods["original price doubled"] += 1

    image_urls = get_images(row)
    if not image_urls:
        missing_images.append(csv_line)

    category_text = (
        str(row.get("category") or "") + " " +
        str(row.get("product_type") or "")
    ).casefold()

    category = (
        "Festive Chiffon"
        if ("festive" in category_text or "party" in category_text)
        else "Daily/Basic Wear"
    )

    stock_text = (
        str(row.get("availability") or "") + " " +
        str(row.get("stock_status") or "")
    ).casefold()
    variant_statuses = [
        str(v.get("variant_availability") or "").casefold()
        for v in variants(row)
    ]

    if (
        "out of stock" in stock_text
        or "sold out" in stock_text
    ):
        stock = "0"
    elif (
        "in stock" in stock_text
        or any("in stock" in status for status in variant_statuses)
    ):
        stock = "1"
    else:
        stock = "0"

    product_name = clean(
        row.get("product_name") or row.get("title") or row.get("name")
    )
    description = clean(
        row.get("description") or row.get("short_description")
    )

    output_rows.append({
        "name": product_name,
        "description": description,
        "price": str(rounded(new_sale)) if new_sale is not None else "",
        "compare at price": (
            str(rounded(new_original)) if new_original is not None else ""
        ),
        "category": category,
        "brand": "Sawera Collection",
        "sku": clean(row.get("sku") or row.get("product_id")),
        "stock": stock,
        "images": image_urls,
        "tags": clean(row.get("tags")),
        "sizes": get_sizes(row),
        "colors": get_color(row),
        "fabric": clean(row.get("fabric") or row.get("material"))
    })

out_name = "SAWERA_COLLECTION_PRODUCTS_UPDATED.csv"
report_name = "SAWERA_COLLECTION_PRODUCTS_VALIDATION.txt"

with open(out_name, "w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=HEADERS)
    writer.writeheader()
    writer.writerows(output_rows)

# Re-open the finished file and validate it.
with open(out_name, "r", encoding="utf-8-sig", newline="") as f:
    result = list(csv.DictReader(f))

brand_hits = [
    (line, col)
    for line, row in enumerate(result, start=2)
    for col, value in row.items()
    if re.search(r"tehzeeb\s*libas|tehzeeblibas", str(value), re.I)
]

bad_prices = [
    line for line, row in enumerate(result, start=2)
    if number(row.get("price")) and (
        not number(row.get("compare at price"))
        or number(row.get("compare at price")) <= number(row.get("price"))
    )
]

report = [
    "SAWERA COLLECTION PRODUCT CSV VALIDATION",
    "========================================",
    f"Source file: {source_name}",
    f"Source product rows: {len(source_rows)}",
    f"Output product rows: {len(result)}",
    f"Target columns correct: {list(result[0].keys()) == HEADERS if result else False}",
    f"No source-brand mentions in output: {not brand_hits}",
    f"Every priced product has original price > sale price: {not bad_prices}",
    f"Products with missing/invalid source price: {len(missing_prices)}",
    f"Products without usable images: {len(missing_images)}",
    "",
    "PRICE RULES",
    "-----------",
    "New sale price = available source sale price (or price) + PKR 1,500.",
    "If a higher original/list/variant original price exists, new original price = source original + PKR 3,000.",
    "Otherwise, new original price = twice the new sale price.",
    "",
    "Pricing summary:",
]
report.extend(f"{k}: {v}" for k, v in sorted(price_methods.items()))
report += [
    "",
    "IMPORTANT NOTES",
    "---------------",
    "Stock is mapped to 1=in stock and 0=out of stock because exact inventory quantities were not supplied.",
    "Product URLs from the source website are not exported; image URLs are retained where usable.",
    "Check product images, prices, and stock before production import.",
]
if missing_prices:
    report.append("Missing/invalid source price rows: " + ", ".join(map(str, missing_prices)))
if missing_images:
    report.append("Rows without usable images: " + ", ".join(map(str, missing_images)))
if brand_hits:
    report.append("Brand-text matches found: " + repr(brand_hits))
if bad_prices:
    report.append("Price validation failures: " + repr(bad_prices))

with open(report_name, "w", encoding="utf-8") as f:
    f.write("\n".join(report) + "\n")

print("Source rows:", len(source_rows))
print("Output rows:", len(result))
print("Price methods:", dict(price_methods))
print("Brand mentions found:", len(brand_hits))
print("Rows with price issues:", len(bad_prices))

files.download(out_name)
files.download(report_name)
