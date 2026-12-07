
import streamlit as st
import pandas as pd
import plotly.express as px
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "processed"

st.set_page_config(
    page_title="SupplyRisk",
    page_icon="📦",
    layout="wide"
)

# Load datasets
simulation = pd.read_csv(DATA / "integrated_simulation_results.csv")
financial = pd.read_csv(DATA / "financial_risk_results.csv")

# Header
st.title("SupplyRisk")
st.subheader("Stochastic Supply Chain Risk Analysis")
st.caption("Multan → Lahore | Milk Transportation")

st.divider()

# Sidebar
st.sidebar.title("Shipment Controls")
quantity = st.sidebar.number_input(
    "Shipment quantity (litres)",
    min_value=1,
    value=100
)

scale = quantity / 100

# KPI calculations
average_travel = simulation["travel_time_hours"].mean()
average_quality_loss = simulation["quality_loss_percent"].mean()
average_financial_loss = financial["estimated_loss"].mean() * scale
var95 = financial["estimated_loss"].quantile(0.95) * scale

# KPI cards
st.header("Supply Chain Overview")

c1, c2, c3, c4 = st.columns(4)

c1.metric("Average Travel Time", f"{average_travel:.2f} hours")
c2.metric("Average Quality Loss", f"{average_quality_loss:.2f}%")
c3.metric("Average Financial Loss", f"PKR {average_financial_loss:,.2f}")
c4.metric("95% VaR", f"PKR {var95:,.2f}")

st.divider()

# Transportation
st.header("1. Transportation Risk")

fig1 = px.histogram(
    simulation,
    x="travel_time_hours",
    nbins=40,
    title="Distribution of Simulated Travel Times",
    labels={"travel_time_hours": "Travel Time (hours)"}
)
st.plotly_chart(fig1, use_container_width=True)

# Quality
st.header("2. Product Deterioration")

c1, c2 = st.columns(2)

with c1:
    fig2 = px.histogram(
        simulation,
        x="quality_loss_percent",
        nbins=40,
        title="Distribution of Quality Loss",
        labels={"quality_loss_percent": "Quality Loss (%)"}
    )
    st.plotly_chart(fig2, use_container_width=True)

with c2:
    fig3 = px.scatter(
        simulation.sample(min(1000, len(simulation)), random_state=42),
        x="average_temperature",
        y="quality_loss_percent",
        title="Temperature vs Quality Loss",
        labels={
            "average_temperature": "Temperature (°C)",
            "quality_loss_percent": "Quality Loss (%)"
        }
    )
    st.plotly_chart(fig3, use_container_width=True)

# Financial risk
st.header("3. Financial Risk Analysis")

fig4 = px.histogram(
    financial,
    x="estimated_loss",
    nbins=40,
    title="Distribution of Financial Loss",
    labels={"estimated_loss": "Estimated Loss (PKR)"}
)
st.plotly_chart(fig4, use_container_width=True)

var95_raw = financial["estimated_loss"].quantile(0.95)
es95_raw = financial.loc[
    financial["estimated_loss"] >= var95_raw,
    "estimated_loss"
].mean()

c1, c2, c3 = st.columns(3)

c1.metric("95% Value at Risk", f"PKR {var95_raw * scale:,.2f}")
c2.metric("95% Expected Shortfall", f"PKR {es95_raw * scale:,.2f}")
c3.metric(
    "Maximum Estimated Loss",
    f"PKR {financial['estimated_loss'].max() * scale:,.2f}"
)

# Shipment records
st.header("4. Shipment Simulation Records")

st.dataframe(
    financial.head(100),
    use_container_width=True
)

st.caption(
    "SupplyRisk is a prototype. Financial estimates use historical "
    "retail prices and illustrative deterioration assumptions."
)
