
import sys
from pathlib import Path

import numpy as np
import pandas as pd

# Make project modules accessible
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from models.transportation import simulate_transportation

# -----------------------------
# 1. Load historical weather
# -----------------------------

weather = pd.read_csv(ROOT / "data/raw/weather_data.csv")
weather["time"] = pd.to_datetime(weather["time"])

# Calculate average temperature between Multan and Lahore
route_weather = (
    weather.pivot(
        index="time",
        columns="city",
        values="temperature_2m"
    )
    .sort_index()
)

route_weather["route_temperature"] = route_weather[
    ["Multan", "Lahore"]
].mean(axis=1)

route_temperatures = route_weather["route_temperature"].to_numpy()

# -----------------------------
# 2. Simulate transportation
# -----------------------------

SIMULATIONS = 10000

travel_times, disruptions = simulate_transportation(
    simulations=SIMULATIONS,
    seed=42
)

rng = np.random.default_rng(123)

# Select historical weather periods for simulated shipments
max_hours = int(np.ceil(travel_times.max()))

valid_starts = len(route_temperatures) - max_hours
start_indices = rng.integers(0, valid_starts, SIMULATIONS)

# -----------------------------
# 3. Calculate deterioration
# -----------------------------

base_rate = 0.015
reference_temp = 20
q10 = 2

results = []

for i in range(SIMULATIONS):

    duration = travel_times[i]
    start = start_indices[i]

    hours = int(np.ceil(duration))

    temperatures = route_temperatures[
        start:start + hours
    ]

    # Account for the final partial hour
    weights = np.ones(hours)
    weights[-1] = duration - (hours - 1)

    # Temperature-dependent deterioration
    rates = base_rate * (
        q10 ** ((temperatures - reference_temp) / 10)
    )

    exposure = np.sum(rates * weights)

    remaining_quality = 100 * np.exp(-exposure)
    quality_loss = 100 - remaining_quality

    results.append({
        "shipment_id": i + 1,
        "travel_time_hours": duration,
        "disruptions": disruptions[i],
        "weather_start": route_weather.index[start],
        "average_temperature": np.average(
            temperatures, weights=weights
        ),
        "remaining_quality_percent": remaining_quality,
        "quality_loss_percent": quality_loss
    })

# -----------------------------
# 4. Save integrated results
# -----------------------------

df = pd.DataFrame(results)

output_dir = ROOT / "data/processed"
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "integrated_simulation_results.csv"
df.to_csv(output_file, index=False)

# -----------------------------
# 5. Display summary
# -----------------------------

print("\nSUPPLYRISK INTEGRATED SIMULATION")
print("--------------------------------")

print("Simulated shipments:", len(df))

print(
    "Average travel time:",
    round(df["travel_time_hours"].mean(), 2),
    "hours"
)

print(
    "Average temperature:",
    round(df["average_temperature"].mean(), 2),
    "°C"
)

print(
    "Average remaining quality:",
    round(df["remaining_quality_percent"].mean(), 2),
    "%"
)

print(
    "Average quality loss:",
    round(df["quality_loss_percent"].mean(), 2),
    "%"
)

print(
    "95th percentile quality loss:",
    round(df["quality_loss_percent"].quantile(0.95), 2),
    "%"
)

print("\nSaved to:", output_file)
