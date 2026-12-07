
import requests
import pandas as pd
from pathlib import Path

locations = {
    "Multan": (30.1575, 71.5249),
    "Lahore": (31.5204, 74.3587)
}

all_data = []

for city, (lat, lon) in locations.items():
    url = "https://archive-api.open-meteo.com/v1/archive"

    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": "2023-01-01",
        "end_date": "2025-12-31",
        "hourly": [
            "temperature_2m",
            "relative_humidity_2m",
            "precipitation",
            "wind_speed_10m"
        ],
        "timezone": "Asia/Karachi"
    }

    print(f"Collecting weather for {city}...")

    response = requests.get(url, params=params, timeout=60)
    response.raise_for_status()

    data = response.json()
    df = pd.DataFrame(data["hourly"])
    df["city"] = city
    all_data.append(df)

weather = pd.concat(all_data, ignore_index=True)

output = Path("data/raw/weather_data.csv")
output.parent.mkdir(parents=True, exist_ok=True)
weather.to_csv(output, index=False)

print("\nCollection completed!")
print("Total records:", len(weather))
print(weather.head())
print("Saved to:", output)
