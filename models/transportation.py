
import numpy as np


def simulate_transportation(
    simulations=10000,
    base_time=6.0,
    disruption_rate=0.08,
    mean_delay=1.5,
    seed=42
):
    """
    Simulates uncertain shipment transportation time.

    Parameters:
        simulations: Number of simulated shipments
        base_time: Normal travel time in hours
        disruption_rate: Expected disruptions per hour
        mean_delay: Average duration of one disruption
        seed: Random seed for reproducibility
    """

    rng = np.random.default_rng(seed)

    # Number of disruptions per shipment
    disruption_counts = rng.poisson(
        disruption_rate * base_time,
        simulations
    )

    # Calculate total delay for every shipment
    total_delays = np.zeros(simulations)

    for i, count in enumerate(disruption_counts):
        if count > 0:
            delays = rng.exponential(
                scale=mean_delay,
                size=count
            )
            total_delays[i] = delays.sum()

    # Total transportation time
    total_times = base_time + total_delays

    return total_times, disruption_counts


if __name__ == "__main__":

    times, disruptions = simulate_transportation()

    print("\nSUPPLYRISK TRANSPORTATION MODEL")
    print("--------------------------------")

    print("Simulated shipments:", len(times))
    print("Normal travel time: 6 hours")

    print("Average arrival time:",
          round(np.mean(times), 2), "hours")

    print("Maximum arrival time:",
          round(np.max(times), 2), "hours")

    print("Average delay:",
          round(np.mean(times - 6), 2), "hours")

    print("Probability of disruption:",
          round(np.mean(disruptions > 0) * 100, 2), "%")

    print("95th percentile arrival time:",
          round(np.percentile(times, 95), 2), "hours")
