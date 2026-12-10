import time
import gc
import json

from copy import deepcopy
from threading import Lock
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import requests

from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from threadpoolctl import threadpool_limits

from common_forecast import (
    CITIES,
    BASE_FEATURES,
    HORIZONS,
    LAGS,
    TREND_FEATURES,
    ROLLING_WINDOWS,
    weather_class
)

from forecast_features import add_extra_features


# ==========================================
# SYSTEM CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

MODEL_DIR = BASE_DIR / "models_forecast_optimized"

API_URL = "https://api.open-meteo.com/v1/forecast"

TIMEZONE = "Asia/Manila"


# ==========================================
# FORECAST CACHE CONFIGURATION
# ==========================================

FORECAST_CACHE = {}

CACHE_DURATION = 300

CACHE_LOCK = Lock()

PREDICTION_LOCK = Lock()

CITY_LOCKS = {
    city: Lock()
    for city in CITIES
}


# ==========================================
# 1. LOAD FORECAST MODELS
# ==========================================

def load_model(horizon):

    path = MODEL_DIR / f"forecast_{horizon}h.joblib"

    if not path.exists():

        raise FileNotFoundError(
            f"Missing model: {path}"
        )

    print(
        f"[MODEL] Loading {horizon}h model",
        flush=True
    )

    bundle = joblib.load(path)

    model = bundle["model"]

    # Reduce parallel CPU and memory usage.

    if hasattr(model, "n_jobs"):

        model.n_jobs = 1

    print(
        f"[MODEL] Loaded {horizon}h model",
        flush=True
    )

    return bundle


# ==========================================
# 2. GET LIVE WEATHER HISTORY
# ==========================================

def get_weather_history(city):

    if city not in CITIES:

        raise ValueError(
            f"Unsupported city: {city}"
        )

    latitude, longitude = CITIES[city]

    parameters = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": ",".join(
            BASE_FEATURES + ["weather_code"]
        ),
        "timezone": TIMEZONE,
        "past_days": 4,
        "forecast_days": 1,
        "wind_speed_unit": "kmh",
        "temperature_unit": "celsius"
    }

    retry_strategy = Retry(
        total=1,
        connect=1,
        read=1,
        backoff_factor=1,
        status_forcelist=[
            500, 502, 503, 504
        ],
        allowed_methods=["GET"],
        respect_retry_after_header=False
    )

    print(
        f"[API] Downloading weather history: {city}",
        flush=True
    )

    with requests.Session() as session:

        adapter = HTTPAdapter(
            max_retries=retry_strategy
        )

        session.mount(
            "https://",
            adapter
        )

        response = session.get(
            API_URL,
            params=parameters,
            timeout=(5, 15)
        )

        response.raise_for_status()

        data = response.json()

    if "hourly" not in data:

        raise ValueError(
            "Weather API returned no hourly data."
        )

    df = pd.DataFrame(
        data["hourly"]
    )

    df["time"] = pd.to_datetime(
        df["time"]
    )

    now = (
        pd.Timestamp.now(tz=TIMEZONE)
        .tz_localize(None)
    )

    current_hour = now.floor("h")

    # Exclude future weather values.

    df = df[
        df["time"] <= current_hour
    ].copy()

    df["city"] = city

    df = df.sort_values("time")

    df = df.drop_duplicates("time")

    df = df.set_index("time")

    hourly_index = pd.date_range(
        end=current_hour,
        periods=73,
        freq="h"
    )

    df = df.reindex(hourly_index)

    df.index.name = "time"

    df["city"] = city

    required = (
        BASE_FEATURES + ["weather_code"]
    )

    if df[required].isna().any().any():

        raise ValueError(
            "Incomplete weather history. "
            "73 consecutive hourly records "
            "are required."
        )

    print(
        f"[API SUCCESS] {len(df)} hourly records",
        flush=True
    )

    return df.reset_index()


# ==========================================
# 3. GENERATE FORECAST FEATURES
# ==========================================

def generate_features(df, city):

    df = df.copy()

    df["time"] = pd.to_datetime(
        df["time"]
    )

    df = df.sort_values("time")

    df["hour"] = df["time"].dt.hour

    df["month"] = df["time"].dt.month

    df["hour_sin"] = np.sin(
        2 * np.pi * df["hour"] / 24
    )

    df["hour_cos"] = np.cos(
        2 * np.pi * df["hour"] / 24
    )

    df["month_sin"] = np.sin(
        2 * np.pi * df["month"] / 12
    )

    df["month_cos"] = np.cos(
        2 * np.pi * df["month"] / 12
    )

    latitude, longitude = CITIES[city]

    df["latitude"] = latitude

    df["longitude"] = longitude

    # Historical lag features.

    for feature in BASE_FEATURES:

        for lag in LAGS:

            df[
                f"{feature}_lag_{lag}h"
            ] = df[feature].shift(lag)

    # Weather changes.

    for feature in TREND_FEATURES:

        for lag in [1, 3, 6]:

            df[
                f"{feature}_change_{lag}h"
            ] = (
                df[feature]
                - df[feature].shift(lag)
            )

    # Rolling averages.

    for feature in TREND_FEATURES:

        for window in ROLLING_WINDOWS:

            df[
                f"{feature}_mean_{window}h"
            ] = df[feature].rolling(
                window=window,
                min_periods=window
            ).mean()

    # Expanded forecasting features.

    df = add_extra_features(df)

    return df.sort_values("time")


# ==========================================
# 4. HISTORICAL TEST PERFORMANCE
# ==========================================

def get_test_performance(horizon):

    path = MODEL_DIR / "final_test_metrics.json"

    if not path.exists():

        return None

    try:

        with open(
            path,
            "r",
            encoding="utf-8-sig"
        ) as file:

            data = json.load(file)

        item = data[f"{horizon}h"]

        metrics = item["optimized_test"]

        accuracy = round(
            metrics["accuracy"] * 100,
            2
        )

        if accuracy >= 70:

            reliability = "Moderate performance"

        elif accuracy >= 55:

            reliability = "Limited performance"

        else:

            reliability = "Experimental forecast"

        return {
            "test_accuracy": accuracy,

            "macro_f1": round(
                metrics["macro_f1"] * 100,
                2
            ),

            "rainy_recall": round(
                metrics["rainy_recall"] * 100,
                2
            ),

            "test_records": item["test_records"],

            "reliability": reliability,

            "evaluation_type": "Historical test",

            "note": (
                "Historical test accuracy is not "
                "the probability that this "
                "individual forecast is correct."
            )
        }

    except (
        OSError,
        ValueError,
        KeyError,
        TypeError
    ):

        return None


# ==========================================
# 5. GENERATE HYBRID FORECAST
# ==========================================

def predict_horizon(
    latest,
    current_label,
    horizon
):

    bundle = load_model(horizon)

    model = bundle["model"]

    features = bundle["features"]

    labels = list(bundle["labels"])

    print("[DEBUG] Supported model labels:", labels, flush=True)
    print("[DEBUG] Current weather label:", repr(current_label), flush=True)

    medians = bundle.get("medians")

    config = bundle["optimization"]

    missing = [
        feature
        for feature in features
        if feature not in latest.columns
    ]

    if missing:

        raise ValueError(
            f"Missing features: {missing}"
        )

    X = latest[features].astype("float32")

    X = X.replace(
        [np.inf, -np.inf],
        np.nan
    )

    if medians is not None:

        X = X.fillna(
            pd.Series(medians)
        )

    if X.isna().any().any():

        raise ValueError(
            "Incomplete forecast input features."
        )

    # Limit numerical-library CPU threads.

    with threadpool_limits(limits=1):

        raw_probabilities = (
            model.predict_proba(X)[0]
        )

    model_classes = list(model.classes_)

    probabilities = np.array(
        [
            raw_probabilities[
                model_classes.index(label)
            ]
            for label in labels
        ],
        dtype=np.float32
    )

    # Persistence probabilities.

    persistence = np.zeros(
        len(labels),
        dtype=np.float32
    )

    if current_label not in labels:

        raise ValueError(
            f"Unsupported weather label: "
            f"{current_label}"
        )

    persistence[
        labels.index(current_label)
    ] = 1.0

    weight = float(
        config["persistence_weight"]
    )

    # Hybrid ML combination.

    probabilities = (
        (1 - weight) * probabilities
        + weight * persistence
    )

    probabilities[
        labels.index("Clear")
    ] *= config["clear_weight"]

    probabilities[
        labels.index("Rainy")
    ] *= config["rainy_weight"]

    probabilities = (
        probabilities
        / max(probabilities.sum(), 1e-12)
    )

    index = int(
        np.argmax(probabilities)
    )

    predicted = labels[index]

    issue_time = latest["time"].iloc[0]

    target_time = (
        issue_time
        + pd.Timedelta(hours=horizon)
    )

    result = {

        "horizon": int(horizon),

        "test_performance": get_test_performance(
            horizon
        ),

        "forecast_time": target_time.isoformat(),

        "prediction": str(predicted),

        "model_score": round(
            float(probabilities[index]) * 100,
            2
        ),

        "algorithm": str(bundle["algorithm"]),

        "persistence_weight": weight,

        "class_scores": {

            str(label): round(
                float(probabilities[i]) * 100,
                2
            )

            for i, label in enumerate(labels)
        }
    }

    # Release references to the loaded model.

    del model
    del bundle
    del X
    del raw_probabilities
    del probabilities
    del persistence

    return result


# ==========================================
# 6. GENERATE ALL FUTURE FORECASTS
# ==========================================

def generate_future_forecast(city):

    history = get_weather_history(city)

    history_records = len(history)

    print(
        "[FEATURES] Generating forecast features",
        flush=True
    )

    engineered = generate_features(
        history,
        city
    )

    latest = engineered.tail(1).copy()

    weather_code = int(
        latest["weather_code"].iloc[0]
    )

    current_label = weather_class(
        weather_code
    )

    print("[DEBUG] Weather code:", weather_code, flush=True)
    print("[DEBUG] Current weather label:", repr(current_label), flush=True)

    issue_time = latest["time"].iloc[0]

    # Release unnecessary DataFrames.

    del history
    del engineered

    gc.collect()

    forecasts = []

    # Load and predict one model at a time.

    for horizon in HORIZONS:

        print(
            f"[PREDICTION] Starting {horizon}h",
            flush=True
        )

        try:

            result = predict_horizon(
                latest,
                current_label,
                horizon
            )

            # Append only once per horizon.

            forecasts.append(result)

            print(
                f"[PREDICTION] Completed {horizon}h",
                flush=True
            )

        finally:

            gc.collect()

            print(
                f"[MEMORY] Cleanup after {horizon}h",
                flush=True
            )

    del latest

    gc.collect()

    return {

        "city": city,

        "timezone": TIMEZONE,

        "generated_at": (
            pd.Timestamp.now(tz=TIMEZONE)
            .isoformat()
        ),

        "forecast_issue_time": (
            issue_time.isoformat()
        ),

        "current_condition": current_label,

        "current_weather_code": weather_code,

        "history_records": history_records,

        "forecast_type": "Hybrid ML Forecast",

        "forecasts": forecasts,

        "note": (
            "Experimental forecasts using "
            "current and historical hourly "
            "weather inputs. Model scores "
            "are not calibrated probabilities."
        )
    }


# ==========================================
# 7. CACHED FUTURE FORECAST
# ==========================================

def get_future_forecast(city):

    if city not in CITIES:

        raise ValueError(
            f"Unsupported city: {city}"
        )

    with CITY_LOCKS[city]:

        current_hour = (
            pd.Timestamp.now(tz=TIMEZONE)
            .tz_localize(None)
            .floor("h")
            .isoformat()
        )

        # Check previously generated predictions.

        with CACHE_LOCK:

            cached = FORECAST_CACHE.get(city)

            if cached is not None:

                age = (
                    time.monotonic()
                    - cached["saved_at"]
                )

                same_hour = (
                    cached["result"][
                        "forecast_issue_time"
                    ] == current_hour
                )

                if (
                    age < CACHE_DURATION
                    and same_hour
                ):

                    result = deepcopy(
                        cached["result"]
                    )

                    result["cached"] = True

                    result["cache_age_seconds"] = round(
                        age,
                        2
                    )

                    print(
                        f"[CACHE HIT] {city}",
                        flush=True
                    )

                    return result

        print(
            f"[FORECAST] Generating predictions for {city}",
            flush=True
        )

        start = time.perf_counter()

        # Prevent simultaneous large model loading.

        with PREDICTION_LOCK:

            result = generate_future_forecast(
                city
            )

        elapsed = round(
            time.perf_counter() - start,
            2
        )

        result["cached"] = False

        result["cache_age_seconds"] = 0

        result["execution_time_seconds"] = elapsed

        # Store only completed prediction results.

        with CACHE_LOCK:

            FORECAST_CACHE[city] = {

                "saved_at": time.monotonic(),

                "result": deepcopy(result)
            }

        print(
            f"[FORECAST SUCCESS] {city}: "
            f"{elapsed} seconds",
            flush=True
        )

        return result


# ==========================================
# 8. TERMINAL TEST
# ==========================================

if __name__ == "__main__":

    import sys
    import traceback

    city = (
        sys.argv[1]
        if len(sys.argv) > 1
        else "Cabadbaran"
    )

    print("=" * 60)

    print("PH LIVE FUTURE WEATHER FORECAST")

    print("=" * 60)

    try:

        result = get_future_forecast(city)

        print(
            "\nCity:",
            result["city"]
        )

        print(
            "Current condition:",
            result["current_condition"]
        )

        print(
            "Forecast issue time:",
            result["forecast_issue_time"]
        )

        print(
            "History records:",
            result["history_records"]
        )

        print(
            "Execution time:",
            result["execution_time_seconds"],
            "seconds"
        )

        print("\nFUTURE WEATHER FORECASTS")

        for item in result["forecasts"]:

            print("\n" + "-" * 45)

            print(
                "Horizon:",
                item["horizon"],
                "hours"
            )

            print(
                "Forecast time:",
                item["forecast_time"]
            )

            print(
                "Prediction:",
                item["prediction"]
            )

            print(
                "Model score:",
                str(item["model_score"]) + "%"
            )

            print(
                "Algorithm:",
                item["algorithm"]
            )

            print(
                "Class scores:",
                item["class_scores"]
            )

            print(
                "Test performance:",
                item["test_performance"]
            )

        print("\nLIVE FORECAST TEST COMPLETED!")

    except Exception as error:

        print(
            "\nERROR TYPE:",
            type(error).__name__
        )

        print(
            "ERROR MESSAGE:",
            str(error)
        )

        traceback.print_exc()

        sys.exit(1)