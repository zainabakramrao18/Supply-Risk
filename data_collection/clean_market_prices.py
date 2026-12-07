
import pandas as pd
from pathlib import Path

# Load downloaded dataset
input_file = Path("data/raw/market_prices_inspected.csv")
output_file = Path("data/processed/market_prices_clean.csv")

df = pd.read_csv(input_file)

# Convert data types
df["date"] = pd.to_datetime(df["date"], errors="coerce")
df["price"] = pd.to_numeric(df["price"], errors="coerce")

# Select our route's markets
markets = ["Multan", "Lahore"]

# Select available perishable commodities
commodities = ["Milk", "Poultry", "Eggs"]

clean = df[
    df["market"].isin(markets)
    & df["commodity"].isin(commodities)
    & (df["pricetype"] == "Retail")
].copy()

# Remove invalid observations
clean = clean.dropna(subset=["date", "price"])
clean = clean[clean["price"] > 0]

# Sort records
clean = clean.sort_values(
    ["commodity", "market", "date"]
)

# Save processed data
output_file.parent.mkdir(parents=True, exist_ok=True)
clean.to_csv(output_file, index=False)

# Display results
print("\nMARKET PRICE DATA CLEANED")
print("Total records:", len(clean))

print("\nDate coverage:")
print(clean["date"].min(), "to", clean["date"].max())

print("\nRecords by market and commodity:")
print(
    clean.groupby(["market", "commodity"])
    .size()
)

print("\nPrice summary:")
print(
    clean.groupby(["market", "commodity"])["price"]
    .agg(["count", "mean", "min", "max"])
)

print("\nUnits:")
print(clean.groupby(["commodity", "unit"]).size())

print("\nSaved to:", output_file)
    