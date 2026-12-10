
import numpy as np
import pandas as pd

from common_forecast import BASE_FEATURES

TREND_VARIABLES = [
    "temperature_2m",
    "relative_humidity_2m",
    "pressure_msl",
    "cloud_cover"
]


def add_extra_features(df):

    df = df.copy()

    df["time"] = pd.to_datetime(df["time"])

    results = []

    for city, group in df.groupby("city"):

        group = group.sort_values("time")

        group = group.drop_duplicates("time")

        group = group.set_index("time")

        # Maintain exact hourly intervals
        index = pd.date_range(
            group.index.min(),
            group.index.max(),
            freq="h"
        )

        group = group.reindex(index)

        group.index.name = "time"

        group["city"] = city

        # Dew point calculation
        temp = group["temperature_2m"]

        humidity = group[
            "relative_humidity_2m"
        ].clip(1, 100)

        alpha = (
            np.log(humidity / 100)
            + (17.27 * temp)
            / (237.7 + temp)
        )

        group["dew_point"] = (
            237.7 * alpha
            / (17.27 - alpha)
        )

        group["dew_point_depression"] = (
            temp - group["dew_point"]
        )

        # Wind direction transformation
        radians = np.deg2rad(
            group["wind_direction_10m"]
        )

        group["wind_sin"] = np.sin(radians)

        group["wind_cos"] = np.cos(radians)

        # Additional historical lag features
        for feature in BASE_FEATURES:

            for lag in [48, 72]:

                group[
                    f"{feature}_lag_{lag}h"
                ] = group[feature].shift(lag)

        # Weather variability
        for feature in TREND_VARIABLES:

            for window in [6, 12, 24, 48, 72]:

                rolling = group[feature].rolling(
                    window,
                    min_periods=window
                )

                group[
                    f"{feature}_std_{window}h"
                ] = rolling.std()

                group[
                    f"{feature}_min_{window}h"
                ] = rolling.min()

                group[
                    f"{feature}_max_{window}h"
                ] = rolling.max()

            for lag in [12, 24, 48, 72]:

                group[
                    f"{feature}_change_{lag}h"
                ] = (
                    group[feature]
                    - group[feature].shift(lag)
                )

        results.append(group.reset_index())

    return pd.concat(
        results,
        ignore_index=True
    )
