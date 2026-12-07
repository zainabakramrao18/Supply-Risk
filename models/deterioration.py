
import numpy as np


def calculate_deterioration(
    temperatures,
    base_rate=0.015,
    reference_temp=20,
    q10=2,
    time_step=1
):
    """
    Calculates product quality deterioration.

    temperatures: Hourly temperatures in Celsius
    base_rate: Illustrative deterioration rate per hour
    reference_temp: Reference temperature in Celsius
    q10: Rate multiplier for every 10°C increase
    time_step: Duration represented by each temperature
    """

    temperatures = np.array(temperatures, dtype=float)

    # Temperature-dependent deterioration rate
    rates = base_rate * (
        q10 ** ((temperatures - reference_temp) / 10)
    )

    # Cumulative deterioration
    cumulative_exposure = np.sum(rates * time_step)

    # Remaining quality percentage
    quality_remaining = 100 * np.exp(-cumulative_exposure)

    quality_lost = 100 - quality_remaining

    return quality_remaining, quality_lost


if __name__ == "__main__":

    # Illustrative hourly shipment temperatures
    temperatures = [25, 27, 29, 31, 33, 32]

    remaining, lost = calculate_deterioration(temperatures)

    print("\nSUPPLYRISK DETERIORATION MODEL")
    print("--------------------------------")

    print("Initial quality: 100%")
    print("Shipment duration:", len(temperatures), "hours")

    print("Average temperature:",
          round(np.mean(temperatures), 2), "°C")

    print("Remaining quality:",
          round(remaining, 2), "%")

    print("Quality lost:",
          round(lost, 2), "%")
