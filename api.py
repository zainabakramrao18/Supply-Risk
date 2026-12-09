
from pathlib import Path
from datetime import date

import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware


# =========================================
# 1. PROJECT CONFIGURATION
# =========================================

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data" / "processed"

INTEGRATED_FILE = DATA_DIR / "integrated_simulation_results.csv"
FINANCIAL_FILE = DATA_DIR / "financial_risk_results.csv"
COMMODITY_FILE = DATA_DIR / "commodity_profiles.csv"
WEATHER_FILE = DATA_DIR / "weather_validated.csv"


# =========================================
# 2. FASTAPI APPLICATION
# =========================================

app = FastAPI(
    title="SupplyRisk API",
    description="Intelligent Commodity Transportation Risk & Cost Optimization System",
    version="1.4.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================
# 3. LOAD EXISTING SIMULATION DATA
# =========================================

def load_data():

    if not INTEGRATED_FILE.exists():
        raise FileNotFoundError(
            f"Missing file: {INTEGRATED_FILE}"
        )

    if not FINANCIAL_FILE.exists():
        raise FileNotFoundError(
            f"Missing file: {FINANCIAL_FILE}"
        )

    integrated = pd.read_csv(INTEGRATED_FILE)
    financial = pd.read_csv(FINANCIAL_FILE)

    return integrated, financial


# =========================================
# 4. LOAD COMMODITY PROFILE DATA
# =========================================

def load_commodity_data():

    if not COMMODITY_FILE.exists():
        raise FileNotFoundError(
            f"Missing commodity dataset: {COMMODITY_FILE}"
        )

    commodities = pd.read_csv(COMMODITY_FILE)

    required_columns = [
        "commodity",
        "category",
        "storage_requirement",
        "primary_risk",
        "secondary_risk",
        "temperature_sensitivity",
        "moisture_sensitivity",
        "handling_sensitivity",
        "packaging_requirement",
        "model_type",
        "parameter_status",
    ]

    for column in required_columns:
        if column not in commodities.columns:
            raise ValueError(
                f"Commodity dataset is missing column: {column}"
            )

    if commodities.empty:
        raise ValueError("Commodity dataset is empty.")

    if commodities["commodity"].isna().any():
        raise ValueError("Some commodity names are missing.")

    commodities = commodities.astype(object).where(
        pd.notna(commodities),
        None
    )

    return commodities


# =========================================
# 5. LOAD HISTORICAL WEATHER DATA
# =========================================

def load_weather_data():

    if not WEATHER_FILE.exists():
        raise FileNotFoundError(
            f"Missing weather dataset: {WEATHER_FILE}"
        )

    weather = pd.read_csv(WEATHER_FILE)

    required_columns = [
        "time",
        "temperature_2m",
        "relative_humidity_2m",
        "precipitation",
        "wind_speed_10m",
        "city",
    ]

    for column in required_columns:
        if column not in weather.columns:
            raise ValueError(
                f"Weather dataset is missing column: {column}"
            )

    if weather.empty:
        raise ValueError("Weather dataset is empty.")

    weather["time"] = pd.to_datetime(
        weather["time"],
        errors="coerce"
    )

    if weather["time"].isna().any():
        raise ValueError(
            "Weather dataset contains invalid timestamps."
        )

    numeric_columns = [
        "temperature_2m",
        "relative_humidity_2m",
        "precipitation",
        "wind_speed_10m",
    ]

    for column in numeric_columns:
        weather[column] = pd.to_numeric(
            weather[column],
            errors="coerce"
        )

    weather["city"] = (
        weather["city"]
        .astype(str)
        .str.strip()
    )

    return weather


# =========================================
# 6. QUALITY-RISK MODEL HELPER FUNCTIONS
# =========================================

def sensitivity_score(value):
    """
    Convert qualitative sensitivity into a numerical
    screening weight.

    These are illustrative initial assumptions,
    not experimentally calibrated parameters.
    """

    scores = {
        "low": 1,
        "moderate": 2,
        "high": 3,
    }

    return scores.get(
        str(value).strip().lower(),
        1
    )


def limit_score(value):
    """
    Restrict an exposure score to the range 0 to 1.
    """

    return max(
        0.0,
        min(float(value), 1.0)
    )


# =========================================
# 7. HEALTH CHECK
# =========================================

@app.get("/")
def home():

    return {
        "message": "SupplyRisk API is running",
        "status": "online",
        "version": "1.4.0",
    }


# =========================================
# 8. COMMODITY INFORMATION API
# =========================================

@app.get("/api/commodities")
def get_commodities():

    try:
        commodities = load_commodity_data()

        return {
            "status": "success",
            "total_commodities": len(commodities),
            "commodities": commodities.to_dict(
                orient="records"
            ),
        }

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 9. DASHBOARD DATA
# =========================================

@app.get("/api/dashboard-data")
def dashboard_data():

    try:
        integrated, financial = load_data()

        required_integrated = [
            "travel_time_hours",
            "remaining_quality_percent",
        ]

        required_financial = ["estimated_loss"]

        for column in required_integrated:
            if column not in integrated.columns:
                raise ValueError(
                    f"Missing column: {column}"
                )

        for column in required_financial:
            if column not in financial.columns:
                raise ValueError(
                    f"Missing column: {column}"
                )

        travel = integrated["travel_time_hours"].dropna()
        quality = integrated["remaining_quality_percent"].dropna()
        losses = financial["estimated_loss"].dropna()

        if travel.empty or quality.empty or losses.empty:
            raise ValueError("Simulation data is empty.")

        var_95 = float(losses.quantile(0.95))

        expected_shortfall = float(
            losses[losses >= var_95].mean()
        )

        return {
            "status": "success",

            "metrics": {
                "average_travel_time": float(travel.mean()),
                "average_remaining_quality": float(quality.mean()),
                "value_at_risk_95": var_95,
                "expected_shortfall_95": expected_shortfall,
                "simulation_count": int(len(integrated)),
            },

            "charts": {
                "travel_times": travel.tolist(),
                "quality_values": quality.tolist(),
                "financial_losses": losses.tolist(),
            },
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 10. TRANSPORTATION RISK DATA
# =========================================

@app.get("/api/transportation-data")
def transportation_data():

    try:
        integrated, _ = load_data()

        required_columns = [
            "travel_time_hours",
            "disruptions",
        ]

        for column in required_columns:
            if column not in integrated.columns:
                raise ValueError(
                    f"Missing column: {column}"
                )

        travel = integrated["travel_time_hours"].dropna()
        disruptions = integrated["disruptions"].dropna()

        if travel.empty or disruptions.empty:
            raise ValueError(
                "Transportation simulation data is empty."
            )

        base_time = 6.0
        disruption_rate = 0.08
        mean_delay = 1.5

        return {
            "status": "success",

            "metrics": {
                "average_travel_time": float(travel.mean()),

                "average_additional_delay": float(
                    (travel - base_time).mean()
                ),

                "disruption_probability": float(
                    (disruptions > 0).mean() * 100
                ),

                "percentile_95_travel_time": float(
                    travel.quantile(0.95)
                ),

                "simulation_count": int(len(travel)),
            },

            "charts": {
                "travel_times": travel.tolist(),
                "disruption_counts": disruptions.astype(int).tolist(),
            },

            "assumptions": {
                "base_travel_time_hours": base_time,
                "disruption_rate_per_hour": disruption_rate,
                "mean_delay_per_disruption_hours": mean_delay,
            },
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 11. DATASET INFORMATION
# =========================================

@app.get("/api/data-info")
def data_info():

    try:
        integrated, financial = load_data()
        commodities = load_commodity_data()

        return {
            "status": "success",
            "integrated_records": len(integrated),
            "financial_records": len(financial),
            "commodity_records": len(commodities),
            "integrated_columns": integrated.columns.tolist(),
            "financial_columns": financial.columns.tolist(),
            "commodity_columns": commodities.columns.tolist(),
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 12. HISTORICAL WEATHER API
# =========================================

@app.get("/api/weather")
def get_weather(city: str, selected_date: date):

    try:
        weather = load_weather_data()

        available_cities = (
            weather["city"]
            .str.lower()
            .unique()
        )

        if city.lower() not in available_cities:
            raise HTTPException(
                status_code=400,
                detail="City not available in weather dataset."
            )

        filtered = weather[
            (weather["city"].str.lower() == city.lower()) &
            (weather["time"].dt.date == selected_date)
        ].copy()

        if filtered.empty:
            raise HTTPException(
                status_code=404,
                detail="No weather records found for this city and date."
            )

        filtered["time"] = filtered["time"].dt.strftime(
            "%Y-%m-%d %H:%M:%S"
        )

        filtered = filtered.astype(object).where(
            pd.notna(filtered),
            None
        )

        return {
            "status": "success",
            "city": city,
            "date": str(selected_date),
            "records_found": len(filtered),

            "weather_records": filtered.to_dict(
                orient="records"
            ),
        }

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 13. DAILY WEATHER SUMMARY API
# =========================================

@app.get("/api/weather/summary")
def get_weather_summary(city: str, selected_date: date):

    try:
        weather = load_weather_data()

        filtered = weather[
            (weather["city"].str.lower() == city.lower()) &
            (weather["time"].dt.date == selected_date)
        ]

        if filtered.empty:
            raise HTTPException(
                status_code=404,
                detail="No weather records found for this city and date."
            )

        temperature = filtered["temperature_2m"]
        humidity = filtered["relative_humidity_2m"]
        precipitation = filtered["precipitation"]
        wind = filtered["wind_speed_10m"]

        return {
            "status": "success",
            "city": city,
            "date": str(selected_date),
            "records_found": len(filtered),

            "summary": {
                "average_temperature_c": (
                    float(temperature.mean())
                    if temperature.notna().any()
                    else None
                ),

                "minimum_temperature_c": (
                    float(temperature.min())
                    if temperature.notna().any()
                    else None
                ),

                "maximum_temperature_c": (
                    float(temperature.max())
                    if temperature.notna().any()
                    else None
                ),

                "average_humidity_percent": (
                    float(humidity.mean())
                    if humidity.notna().any()
                    else None
                ),

                "total_precipitation_mm": (
                    float(precipitation.sum())
                    if precipitation.notna().any()
                    else None
                ),

                "average_wind_speed_kmh": (
                    float(wind.mean())
                    if wind.notna().any()
                    else None
                ),
            },
        }

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 14. COMMODITY QUALITY-RISK ASSESSMENT API
# =========================================

@app.get("/api/quality-risk")
def quality_risk_assessment(
    commodity: str,
    city: str,
    selected_date: date,
    travel_time_hours: float = 6.0,
):

    try:
        # Validate travel duration.
        if travel_time_hours <= 0 or travel_time_hours > 72:
            raise HTTPException(
                status_code=400,
                detail="Travel time must be greater than 0 and no more than 72 hours."
            )

        # Load commodity profiles.
        commodities = load_commodity_data()

        selected = commodities[
            commodities["commodity"].str.lower()
            == commodity.strip().lower()
        ]

        if selected.empty:
            raise HTTPException(
                status_code=404,
                detail="Commodity not found."
            )

        profile = selected.iloc[0]

        # Load historical weather.
        weather = load_weather_data()

        filtered = weather[
            (weather["city"].str.lower() == city.strip().lower())
            & (weather["time"].dt.date == selected_date)
        ]

        if filtered.empty:
            raise HTTPException(
                status_code=404,
                detail="No weather data found for the selected city and date."
            )

        # Calculate daily environmental conditions.
        avg_temperature = filtered["temperature_2m"].mean()
        avg_humidity = filtered["relative_humidity_2m"].mean()
        total_precipitation = filtered["precipitation"].sum()

        if pd.isna(avg_temperature) or pd.isna(avg_humidity):
            raise HTTPException(
                status_code=422,
                detail="Insufficient temperature or humidity data."
            )

        # Convert qualitative sensitivities into weights.
        temperature_weight = sensitivity_score(
            profile["temperature_sensitivity"]
        )

        moisture_weight = sensitivity_score(
            profile["moisture_sensitivity"]
        )

        handling_weight = sensitivity_score(
            profile["handling_sensitivity"]
        )

        # Illustrative environmental exposure indicators.
        # Thresholds are not experimentally calibrated.

        temperature_exposure = limit_score(
            (avg_temperature - 20) / 25
        )

        humidity_exposure = limit_score(
            (avg_humidity - 50) / 50
        )

        precipitation_exposure = limit_score(
            total_precipitation / 10
        )

        moisture_exposure = max(
            humidity_exposure,
            precipitation_exposure
        )

        handling_exposure = limit_score(
            travel_time_hours / 24
        )

        # Weighted quality-risk screening score.
        weighted_exposure = (
            temperature_exposure * temperature_weight
            + moisture_exposure * moisture_weight
            + handling_exposure * handling_weight
        )

        total_weight = (
            temperature_weight
            + moisture_weight
            + handling_weight
        )

        risk_score = (
            weighted_exposure / total_weight
        ) * 100

        # Screening categories, not failure probabilities.
        if risk_score < 33:
            risk_level = "Low"
        elif risk_score < 66:
            risk_level = "Moderate"
        else:
            risk_level = "High"

        return {
            "status": "success",
            "commodity": profile["commodity"],
            "city": city,
            "date": str(selected_date),

            "weather_conditions": {
                "average_temperature_c": round(
                    float(avg_temperature), 2
                ),
                "average_humidity_percent": round(
                    float(avg_humidity), 2
                ),
                "total_precipitation_mm": round(
                    float(total_precipitation), 2
                ),
            },

            "shipment_conditions": {
                "travel_time_hours": travel_time_hours,
            },

            "sensitivity_profile": {
                "temperature": profile["temperature_sensitivity"],
                "moisture": profile["moisture_sensitivity"],
                "handling": profile["handling_sensitivity"],
            },

            "exposure_scores": {
                "temperature_exposure": round(
                    temperature_exposure * 100, 2
                ),
                "moisture_exposure": round(
                    moisture_exposure * 100, 2
                ),
                "handling_exposure": round(
                    handling_exposure * 100, 2
                ),
            },

            "quality_risk_assessment": {
                "risk_score": round(risk_score, 2),
                "risk_level": risk_level,
                "interpretation": (
                    "Higher scores indicate greater combined "
                    "environmental and handling exposure."
                ),
            },

            "model_information": {
                "model_type": "Qualitative weighted exposure screening",
                "parameter_status": "Illustrative initial assumptions",
                "calibrated_damage_prediction": False,
                "disclaimer": (
                    "This score is a screening indicator, not a "
                    "probability of spoilage or a measured percentage "
                    "of physical quality loss. Exposure thresholds "
                    "and sensitivity weights require validation."
                ),
            },
        }

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# =========================================
# 15. ROUTE, VEHICLE AND PACKAGING DATA (READ-ONLY)
# =========================================

ROUTE_FILE = DATA_DIR / "route_data.csv"
VEHICLE_FILE = DATA_DIR / "vehicle_data.csv"
PACKAGING_FILE = DATA_DIR / "packaging_data.csv"
PRICE_FILE = DATA_DIR / "monthly_market_prices.csv"


def read_table(path):
    """
    Read a processed CSV file and return JSON-safe records.
    Empty cells are returned as null so the frontend can show
    'data required' instead of inventing values.
    """

    if not path.exists():
        raise FileNotFoundError(f"Missing dataset: {path}")

    table = pd.read_csv(path)

    return table.astype(object).where(pd.notna(table), None)


def table_response(path, key):

    try:
        table = read_table(path)

        return {
            "status": "success",
            key: table.to_dict(orient="records"),
        }

    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/api/route-data")
def get_route_data():
    return table_response(ROUTE_FILE, "routes")


@app.get("/api/vehicle-data")
def get_vehicle_data():
    return table_response(VEHICLE_FILE, "vehicles")


@app.get("/api/packaging-data")
def get_packaging_data():
    return table_response(PACKAGING_FILE, "packaging")


# =========================================
# 16. HISTORICAL MARKET PRICES
# =========================================

@app.get("/api/prices")
def get_prices():
    """
    Historical monthly market-price summary per commodity and
    market, plus the monthly series for trend charts.
    """

    try:
        prices = read_table(PRICE_FILE)

        prices["average_price"] = pd.to_numeric(
            prices["average_price"], errors="coerce"
        )

        prices = prices.dropna(subset=["average_price"])

        summary = []

        for (commodity, market, unit), group in prices.groupby(
            ["commodity", "market", "unit"]
        ):
            summary.append({
                "commodity": commodity,
                "market": market,
                "unit": unit,
                "mean_price": float(group["average_price"].mean()),
                "min_price": float(group["average_price"].min()),
                "max_price": float(group["average_price"].max()),
                "months": int(len(group)),
                "first_month": str(group["month"].min()),
                "last_month": str(group["month"].max()),
            })

        series = prices[
            ["month", "market", "commodity", "average_price"]
        ].to_dict(orient="records")

        return {
            "status": "success",
            "summary": summary,
            "series": series,
        }

    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# =========================================
# 17. DATASET SUMMARY AND DATA-QUALITY INDICATORS
# =========================================

@app.get("/api/dataset-summary")
def dataset_summary():
    """
    Record counts, completeness and coverage for each dataset.
    Used by the Data Insights page.
    """

    try:
        datasets = {
            "Integrated simulation results": INTEGRATED_FILE,
            "Financial risk results": FINANCIAL_FILE,
            "Commodity profiles": COMMODITY_FILE,
            "Weather (validated)": WEATHER_FILE,
            "Monthly market prices": PRICE_FILE,
            "Route data": ROUTE_FILE,
            "Vehicle data": VEHICLE_FILE,
            "Packaging data": PACKAGING_FILE,
        }

        result = []

        for name, path in datasets.items():

            if not path.exists():
                result.append({
                    "name": name,
                    "available": False,
                })
                continue

            table = pd.read_csv(path)

            cells = table.size
            missing = int(table.isna().sum().sum())

            columns = []

            for column in table.columns:
                columns.append({
                    "name": column,
                    "missing": int(table[column].isna().sum()),
                })

            result.append({
                "name": name,
                "available": True,
                "rows": int(len(table)),
                "columns": int(len(table.columns)),
                "missing_cells": missing,
                "completeness_percent": (
                    round(100 * (1 - missing / cells), 2)
                    if cells else 0.0
                ),
                "column_detail": columns,
            })

        # Monthly weather averages by city.
        weather = load_weather_data()

        weather["month"] = weather["time"].dt.strftime("%Y-%m")

        monthly = (
            weather.groupby(["city", "month"])
            .agg(
                temperature=("temperature_2m", "mean"),
                humidity=("relative_humidity_2m", "mean"),
                precipitation=("precipitation", "sum"),
            )
            .reset_index()
        )

        return {
            "status": "success",
            "datasets": result,
            "weather_monthly": monthly.round(2).to_dict(
                orient="records"
            ),
            "weather_range": {
                "start": str(weather["time"].min()),
                "end": str(weather["time"].max()),
            },
        }

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
