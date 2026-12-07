
import requests
import pandas as pd
from pathlib import Path

# Project paths
output_dir = Path("data/raw")
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "wfp_food_prices_pakistan.csv"

# HDX API
api_url = (
    "https://data.humdata.org/api/3/action/"
    "package_show?id=wfp-food-prices-for-pakistan"
)

print("Connecting to HDX...")

response = requests.get(api_url, timeout=60)
response.raise_for_status()

package = response.json()

if not package.get("success"):
    raise Exception("HDX API could not return the dataset.")

resources = package["result"]["resources"]

# Find the full food prices CSV, excluding QuickCharts
candidates = [
    r for r in resources
    if "food_prices" in (
        str(r.get("name", "")) + str(r.get("url", ""))
    ).lower()
    and "qc" not in (
        str(r.get("name", "")) + str(r.get("url", ""))
    ).lower()
    and str(r.get("url", "")).lower().endswith(".csv")
]

if not candidates:
    print("Available resources:")
    for r in resources:
        print(r.get("name"), r.get("url"))
    raise Exception("Full CSV resource not found.")

download_url = candidates[0]["url"]

print("Downloading WFP food prices...")
file_response = requests.get(download_url, timeout=120)
file_response.raise_for_status()

output_file.write_bytes(file_response.content)

print("\nDownload completed!")
print("Saved to:", output_file)

# Inspect dataset
df = pd.read_csv(output_file, dtype=str)

# Remove the HXL metadata row if present
if "date" in df.columns:
    df = df[
        ~df["date"].astype(str).str.startswith("#")
    ].copy()

print("\nDataset shape:", df.shape)

print("\nAvailable columns:")
print(df.columns.tolist())

if "commodity" in df.columns:
    print("\nAvailable commodities:")
    print(sorted(df["commodity"].dropna().unique()))

if "market" in df.columns:
    print("\nAvailable markets:")
    print(sorted(df["market"].dropna().unique()))

print("\nFirst five observations:")
print(df.head())

# Save the cleaned copy separately
clean_file = output_dir / "market_prices_inspected.csv"
df.to_csv(clean_file, index=False)

print("\nInspected data saved to:", clean_file)
