
import pandas as pd
from pathlib import Path

# Input files
weather_file = "data/raw/weather_data.csv"
price_file = "data/processed/market_prices_clean.csv"

# Output folder
output_dir = Path("data/processed")
output_dir.mkdir(parents=True, exist_ok=True)

# -------------------------
# 1. Prepare monthly prices
# -------------------------

prices = pd.read_csv(price_file)
prices["date"] = pd.to_datetime(prices["date"])

prices["month"] = prices["date"].dt.to_period("M").astype(str)

monthly_prices = (
    prices.groupby(
        ["month", "market", "commodity", "unit"],
        as_index=False
    )
    .agg(
        average_price=("price", "mean"),
        minimum_price=("price", "min"),
        maximum_price=("price", "max"),
        observations=("price", "count")
    )
)

monthly_prices.to_csv(
    output_dir / "monthly_market_prices.csv",
    index=False
)

# -------------------------
# 2. Prepare monthly weather
# -------------------------

weather = pd.read_csv(weather_file)
weather["time"] = pd.to_datetime(weather["time"])

weather["month"] = weather["time"].dt.to_period("M").astype(str)

monthly_weather = (
    weather.groupby(["month", "city"], as_index=False)
    .agg(
        avg_temperature=("temperature_2m", "mean"),
        avg_humidity=("relative_humidity_2m", "mean"),
        total_precipitation=("precipitation", "sum"),
        avg_wind_speed=("wind_speed_10m", "mean")
    )
)

monthly_weather.to_csv(
    output_dir / "monthly_weather.csv",
    index=False
)

# -------------------------
# 3. Display results
# -------------------------

print("\nMODEL DATA PREPARATION COMPLETED")

print("\nMonthly price records:", len(monthly_prices))
print("Monthly weather records:", len(monthly_weather))

print("\nPrice dataset preview:")
print(monthly_prices.head())

print("\nWeather dataset preview:")
print(monthly_weather.head())

print("\nFiles saved:")
print("data/processed/monthly_market_prices.csv")
print("data/processed/monthly_weather.csv")
