
import numpy as np
import pandas as pd
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# -----------------------------
# 1. Load simulation results
# -----------------------------

simulation_file = (
    ROOT / "data/processed/integrated_simulation_results.csv"
)

price_file = (
    ROOT / "data/processed/monthly_market_prices.csv"
)

simulation = pd.read_csv(simulation_file)
prices = pd.read_csv(price_file)

# -----------------------------
# 2. Select commodity
# -----------------------------

COMMODITY = "Milk"
MARKET = "Lahore"
QUANTITY = 100  # litres per shipment

selected_prices = prices[
    (prices["commodity"] == COMMODITY)
    & (prices["market"] == MARKET)
].copy()

if selected_prices.empty:
    raise ValueError("No matching commodity price data found.")

price_values = pd.to_numeric(
    selected_prices["average_price"], errors="coerce"
).dropna()

price_values = price_values[price_values > 0]

if price_values.empty:
    raise ValueError("No valid prices found.")

# -----------------------------
# 3. Assign historical prices
# -----------------------------

rng = np.random.default_rng(42)

sampled_prices = rng.choice(
    price_values.to_numpy(),
    size=len(simulation),
    replace=True
)

simulation["price_per_unit"] = sampled_prices

# -----------------------------
# 4. Calculate financial losses
# -----------------------------

simulation["baseline_value"] = (
    QUANTITY * simulation["price_per_unit"]
)

simulation["estimated_loss"] = (
    simulation["baseline_value"]
    * simulation["quality_loss_percent"] / 100
)

simulation["remaining_value"] = (
    simulation["baseline_value"]
    - simulation["estimated_loss"]
)

# -----------------------------
# 5. Calculate risk measures
# -----------------------------

losses = simulation["estimated_loss"]

average_loss = losses.mean()
maximum_loss = losses.max()

var_95 = np.percentile(losses, 95)

expected_shortfall_95 = losses[
    losses >= var_95
].mean()

# -----------------------------
# 6. Display results
# -----------------------------

print("\nSUPPLYRISK FINANCIAL RISK MODEL")
print("--------------------------------")

print("Commodity:", COMMODITY)
print("Market:", MARKET)
print("Shipment quantity:", QUANTITY, "litres")
print("Currency: PKR")

print("\nFinancial risk results:")

print("Average estimated loss: PKR",
      round(average_loss, 2))

print("Maximum estimated loss: PKR",
      round(maximum_loss, 2))

print("95% VaR: PKR",
      round(var_95, 2))

print("95% Expected Shortfall: PKR",
      round(expected_shortfall_95, 2))

print("\nAverage baseline shipment value: PKR",
      round(simulation["baseline_value"].mean(), 2))

print("Average remaining shipment value: PKR",
      round(simulation["remaining_value"].mean(), 2))

# -----------------------------
# 7. Save financial results
# -----------------------------

output_file = (
    ROOT / "data/processed/financial_risk_results.csv"
)

simulation.to_csv(output_file, index=False)

print("\nDetailed results saved to:")
print(output_file)
