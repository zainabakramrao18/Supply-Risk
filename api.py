
from pathlib import Path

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


# =========================================
# 2. FASTAPI APPLICATION
# =========================================

app = FastAPI(
    title="SupplyRisk API",
    description="Stochastic Supply Chain Risk Analysis API",
    version="1.1.0",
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
# 3. LOAD SIMULATION DATA
# =========================================

def load_data():

    if not INTEGRATED_FILE.exists():
        raise FileNotFoundError(f"Missing file: {INTEGRATED_FILE}")

    if not FINANCIAL_FILE.exists():
        raise FileNotFoundError(f"Missing file: {FINANCIAL_FILE}")

    integrated = pd.read_csv(INTEGRATED_FILE)
    financial = pd.read_csv(FINANCIAL_FILE)

    return integrated, financial


# =========================================
# 4. HEALTH CHECK
# =========================================

@app.get("/")
def home():

    return {
        "message": "SupplyRisk API is running",
        "status": "online",
    }


# =========================================
# 5. DASHBOARD DATA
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
                raise ValueError(f"Missing column: {column}")

        for column in required_financial:
            if column not in financial.columns:
                raise ValueError(f"Missing column: {column}")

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
        raise HTTPException(status_code=500, detail=str(error))


# =========================================
# 6. TRANSPORTATION RISK DATA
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
                raise ValueError(f"Missing column: {column}")

        travel = integrated["travel_time_hours"].dropna()
        disruptions = integrated["disruptions"].dropna()

        if travel.empty or disruptions.empty:
            raise ValueError("Transportation simulation data is empty.")

        # Original illustrative model assumptions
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
        raise HTTPException(status_code=500, detail=str(error))


# =========================================
# 7. DATASET INFORMATION
# =========================================

@app.get("/api/data-info")
def data_info():

    try:
        integrated, financial = load_data()

        return {
            "status": "success",
            "integrated_records": len(integrated),
            "financial_records": len(financial),
            "integrated_columns": integrated.columns.tolist(),
            "financial_columns": financial.columns.tolist(),
        }

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
