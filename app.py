import os
import json
import math
import sqlite3
import threading
import time

from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import requests

from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from flask import (
    Flask,
    render_template,
    request,
    redirect,
    url_for,
    session,
    jsonify
)

from werkzeug.security import (
    check_password_hash,
    generate_password_hash
)

from common import CITIES, FEATURES, weather_class


# ==========================================
# FLASK CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static")
)

app.secret_key = os.environ.get(
    "FLASK_SECRET_KEY",
    os.urandom(32)
)

USERNAME = os.environ.get(
    "APP_USERNAME",
    "student"
)

if not os.environ.get("APP_PASSWORD"):
    raise RuntimeError(
        "Set APP_PASSWORD before starting Flask"
    )

PASSWORD_HASH = generate_password_hash(
    os.environ["APP_PASSWORD"]
)


# ==========================================
# WEATHER API CONNECTION
# ==========================================

weather_session = requests.Session()

retry_strategy = Retry(
    total=1,
    connect=1,
    read=1,
    backoff_factor=1,
    status_forcelist=[
        429, 500, 502, 503, 504
    ],
    allowed_methods=["GET"],
    respect_retry_after_header=False
)

adapter = HTTPAdapter(
    max_retries=retry_strategy
)

weather_session.mount(
    "https://",
    adapter
)


# ==========================================
# MODEL CONFIGURATION
# ==========================================

ORIGINAL_MODEL = (
    BASE_DIR
    / "models_improved"
    / "weather_model.joblib"
)

CANDIDATE_MODEL = (
    BASE_DIR
    / "models"
    / "weather_model_candidate.joblib"
)

THRESHOLD_FILE = (
    BASE_DIR
    / "models"
    / "rainy_threshold_results.json"
)

USE_CANDIDATE = False

MODEL_PATH = (
    CANDIDATE_MODEL
    if USE_CANDIDATE
    else ORIGINAL_MODEL
)

MODEL_NAME = (
    "Random Forest - Experiment A"
    if USE_CANDIDATE
    else "Histogram Gradient Boosting"
)

model = None
rainy_threshold = None
model_error = None

try:

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Missing model: {MODEL_PATH}"
        )

    model = joblib.load(MODEL_PATH)

    if USE_CANDIDATE:

        threshold_data = json.loads(
            THRESHOLD_FILE.read_text(
                encoding="utf-8-sig"
            )
        )

        rainy_threshold = float(
            threshold_data["best_threshold"]
        )

        if not 0 <= rainy_threshold <= 1:
            raise ValueError(
                "Invalid Rainy threshold"
            )

        if "Rainy" not in model.classes_:
            raise ValueError(
                "Rainy class missing"
            )

    print("=" * 60)
    print("PH WEATHER ML SYSTEM")
    print("Loaded model:", MODEL_PATH.name)
    print("Algorithm:", MODEL_NAME)
    print("Rainy threshold:", rainy_threshold)
    print("Model status: READY")
    print("=" * 60)

except Exception as exc:

    model = None
    model_error = str(exc)

    print("Model loading error:", model_error)


# ==========================================
# AUTHENTICATION
# ==========================================

def authenticated():
    return bool(session.get("login"))


@app.route("/", methods=["GET", "POST"])
def login():

    if authenticated():
        return redirect(url_for("dashboard"))

    error = None

    if request.method == "POST":

        username = request.form.get(
            "username", ""
        )

        password = request.form.get(
            "password", ""
        )

        if (
            username == USERNAME
            and check_password_hash(
                PASSWORD_HASH,
                password
            )
        ):

            session["login"] = True

            return redirect(
                url_for("dashboard")
            )

        error = "Invalid username or password"

    return render_template(
        "login.html",
        error=error
    )


@app.route("/logout")
def logout():

    session.clear()

    return redirect(
        url_for("login")
    )


# ==========================================
# FEATURE METADATA
# ==========================================

_META = {

    "temperature_2m": (
        "Temperature", "°C",
        -10, 50, 0.5, 28
    ),

    "relative_humidity_2m": (
        "Humidity", "%",
        0, 100, 1, 75
    ),

    "pressure_msl": (
        "Pressure", "hPa",
        900, 1100, 0.5, 1010
    ),

    "wind_speed_10m": (
        "Wind speed", "km/h",
        0, 250, 0.5, 10
    ),

    "wind_direction_10m": (
        "Wind direction", "°",
        0, 360, 1, 90
    ),

    "cloud_cover": (
        "Cloud cover", "%",
        0, 100, 1, 50
    )
}

FEATURE_META = [

    {
        "name": name,
        "label": _META[name][0],
        "unit": _META[name][1],
        "min": _META[name][2],
        "max": _META[name][3],
        "step": _META[name][4],
        "default": _META[name][5]
    }

    for name in FEATURES
    if name in _META
]


# ==========================================
# DASHBOARD
# ==========================================

@app.route("/dashboard")
def dashboard():

    if not authenticated():
        return redirect(url_for("login"))

    return render_template(
        "dashboard.html",
        cities=list(CITIES.keys()),
        features=FEATURE_META
    )


# ==========================================
# MODEL PERFORMANCE PAGE
# ==========================================

@app.route("/performance")
def performance():

    if not authenticated():
        return redirect(url_for("login"))

    folder = BASE_DIR / "models_improved"

    metrics_path = (
        folder / "metrics.json"
    )

    comparison_path = (
        folder / "comparison.json"
    )

    metrics = None

    try:

        if metrics_path.exists():

            metrics = json.loads(
                metrics_path.read_text(
                    encoding="utf-8-sig"
                )
            )

            if comparison_path.exists():

                metrics["comparison_2026"] = (
                    json.loads(
                        comparison_path.read_text(
                            encoding="utf-8-sig"
                        )
                    )
                )

    except Exception:

        app.logger.exception(
            "Unable to load performance metrics"
        )

    return render_template(
        "performance.html",
        metrics=metrics
    )


# ==========================================
# FEATURE IMPORTANCE
# ==========================================

def get_feature_importance():

    if model is None:
        return []

    path = (
        BASE_DIR
        / "models_improved"
        / "feature_importance.json"
    )

    if not path.exists():
        return []

    friendly_names = {

        "temperature_2m":
            "Temperature",

        "relative_humidity_2m":
            "Humidity",

        "pressure_msl":
            "Atmospheric Pressure",

        "wind_speed_10m":
            "Wind Speed",

        "wind_direction_10m":
            "Wind Direction",

        "cloud_cover":
            "Cloud Cover"
    }

    try:

        items = json.loads(
            path.read_text(
                encoding="utf-8-sig"
            )
        )

        results = []

        for item in items:

            feature = item["feature"]

            results.append({

                "feature": feature,

                "name": friendly_names.get(
                    feature,
                    feature
                ),

                "importance": round(
                    float(item["importance"])
                    * 100,
                    2
                )
            })

        return sorted(
            results,
            key=lambda item: item["importance"],
            reverse=True
        )

    except Exception:

        app.logger.exception(
            "Feature importance unavailable"
        )

        return []


# ==========================================
# CURRENT WEATHER CLASSIFICATION
# ==========================================

def predict_weather(current):

    if model is None:

        raise RuntimeError(
            "Current weather model unavailable"
        )

    input_data = pd.DataFrame([{

        feature: current.get(feature)

        for feature in FEATURES

    }])

    probabilities = model.predict_proba(
        input_data
    )[0]

    classes = [

        str(label)

        for label in model.classes_
    ]

    selected_index = int(
        np.argmax(probabilities)
    )

    if (
        USE_CANDIDATE
        and rainy_threshold is not None
        and "Rainy" in classes
    ):

        rainy_index = classes.index(
            "Rainy"
        )

        if (
            probabilities[rainy_index]
            >= rainy_threshold
        ):

            selected_index = rainy_index

        else:

            non_rainy = probabilities.copy()

            non_rainy[rainy_index] = -1

            selected_index = int(
                np.argmax(non_rainy)
            )

    prediction = classes[selected_index]

    class_probabilities = {

        label: round(
            float(probability) * 100,
            2
        )

        for label, probability in zip(
            classes,
            probabilities
        )
    }

    return {

        "prediction": prediction,

        "confidence": round(
            float(probabilities[selected_index])
            * 100,
            1
        ),

        "class_probabilities":
            class_probabilities,

        "model_name": MODEL_NAME,

        "rainy_threshold":
            rainy_threshold
            if USE_CANDIDATE
            else None
    }


# ==========================================
# PERSISTENT WEATHER CACHE CONFIGURATION
# ==========================================

CACHE_TTL_SECONDS = 300

MAX_CACHE_AGE = 24 * 3600

CACHE_DIR = (
    BASE_DIR
    / "data"
    / "weather_cache"
)

_forecast_cache = {}

_cache_lock = threading.Lock()


# ==========================================
# LOAD SAVED WEATHER CACHE
# ==========================================

def load_disk_cache(city):

    try:

        path = CACHE_DIR / f"{city}.json"

        if not path.exists():
            return None

        entry = json.loads(
            path.read_text(
                encoding="utf-8"
            )
        )

        if not all(
            key in entry["data"]
            for key in (
                "current",
                "hourly",
                "daily"
            )
        ):
            return None

        age = (
            time.time()
            - float(entry["time"])
        )

        if 0 <= age <= MAX_CACHE_AGE:

            entry["time"] = float(
                entry["time"]
            )

            return entry

        return None

    except (
        OSError,
        ValueError,
        TypeError,
        KeyError
    ):

        return None


# ==========================================
# SAVE WEATHER CACHE
# ==========================================


def save_disk_cache(city, entry):
    try:
        CACHE_DIR.mkdir(
            parents=True,
            exist_ok=True
        )

        path = CACHE_DIR / f"{city}.json"
        temp = path.with_suffix(".tmp")

        temp.write_text(
            json.dumps(
                entry,
                ensure_ascii=False
            ),
            encoding="utf-8"
        )

        temp.replace(path)

        print("Weather cache saved:", city)

    except OSError as exc:
        app.logger.warning(
            "Disk weather cache unavailable for %s; skipping: %s",
            city,
            exc
        )


# ==========================================
# PREDICTION HISTORY DATABASE
# ==========================================

# Production: set DATABASE_URL to a managed PostgreSQL connection string
# (for example, Neon). Local development: SQLite remains available.
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
USE_POSTGRES_HISTORY = bool(DATABASE_URL)

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgres://", "postgresql://", 1
    )


def _history_db():
    """Open a history database connection and ensure its table exists."""
    if USE_POSTGRES_HISTORY:
        try:
            import psycopg
        except ImportError as exc:
            raise RuntimeError(
                "PostgreSQL support is missing. Install the psycopg[binary] package."
            ) from exc

        conn = psycopg.connect(
            DATABASE_URL,
            connect_timeout=10,
            sslmode="require"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS history (
                id BIGSERIAL PRIMARY KEY,
                ts TEXT NOT NULL,
                city TEXT NOT NULL,
                prediction TEXT,
                confidence DOUBLE PRECISION,
                api_condition TEXT,
                matched INTEGER
            )
            """
        )
        conn.commit()
        return conn

    # SQLite is intended for local development only. On Enzonic Functions,
    # configure DATABASE_URL because the deployed application filesystem
    # is read-only and function instances are not durable storage.
    HISTORY_DB = BASE_DIR / "data" / "history.db"
    HISTORY_DB.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(HISTORY_DB), timeout=15)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT NOT NULL,
            city TEXT NOT NULL,
            prediction TEXT,
            confidence REAL,
            api_condition TEXT,
            matched INTEGER
        )
        """
    )
    return conn


def _history_execute(conn, sql, params=()):
    """Execute parameterized SQL on either SQLite or PostgreSQL."""
    if USE_POSTGRES_HISTORY:
        sql = sql.replace("?", "%s")
    return conn.execute(sql, params)


# ==========================================
# SAVE PREDICTION HISTORY
# ==========================================

def log_history(
    city,
    prediction,
    confidence,
    api_condition
):
    try:
        conn = _history_db()
        try:
            with conn:
                _history_execute(
                    conn,
                    """
                    INSERT INTO history
                    (ts, city, prediction, confidence, api_condition, matched)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        datetime.now(timezone.utc).isoformat(timespec="seconds"),
                        city,
                        prediction,
                        confidence,
                        api_condition,
                        int(prediction == api_condition)
                    )
                )
                _history_execute(
                    conn,
                    """
                    DELETE FROM history
                    WHERE id NOT IN (
                        SELECT id FROM history
                        ORDER BY id DESC LIMIT 500
                    )
                    """
                )
        finally:
            conn.close()
    except Exception as exc:
        app.logger.exception("History logging skipped: %s", exc)


# ==========================================
# OPEN-METEO LIVE WEATHER API
# ==========================================

def request_open_meteo(city):

    latitude, longitude = CITIES[city]

    print(
        "Requesting weather for:",
        city
    )

    response = weather_session.get(

        "https://api.open-meteo.com/v1/forecast",

        params={

            "latitude": latitude,

            "longitude": longitude,

            "current": ",".join(

                list(FEATURES) + [

                    "weather_code",

                    "apparent_temperature",

                    "is_day",

                    "precipitation",

                    "rain",

                    "showers"
                ]
            ),

            "hourly": (

                "temperature_2m,"

                "weather_code,"

                "wind_speed_10m"
            ),

            "daily": (

                "weather_code,"

                "temperature_2m_max,"

                "temperature_2m_min,"

                "sunrise,"

                "sunset"
            ),

            "timezone": "Asia/Manila",

            "forecast_days": 5,

            "wind_speed_unit": "kmh",

            "temperature_unit": "celsius"
        },

        timeout=(5, 15)
    )

    response.raise_for_status()

    data = response.json()

    for key in (
        "current",
        "daily",
        "hourly"
    ):

        if key not in data:

            raise KeyError(
                f"Missing '{key}' in API response"
            )

    print(
        "Weather received:",
        city
    )

    return data


# ==========================================
# SMART WEATHER CACHE AND OFFLINE FALLBACK
# ==========================================

def fetch_forecast(city, fresh=False):

    if city not in CITIES:

        raise ValueError(
            "Unsupported city"
        )

    with _cache_lock:

        entry = (
            _forecast_cache.get(city)
            or load_disk_cache(city)
        )

    now = time.time()

    if entry:

        age = now - entry["time"]

        if not 0 <= age <= MAX_CACHE_AGE:

            entry = None

    # Use recently retrieved data.

    if (
        entry
        and not fresh
        and now - entry["time"]
            < CACHE_TTL_SECONDS
    ):

        print(
            "Using recent cached weather:",
            city
        )

        return (

            entry["data"],

            entry["time"],

            True,

            False
        )

    # Try retrieving live weather.

    try:

        data = request_open_meteo(city)

    except (
        requests.RequestException,
        KeyError,
        ValueError,
        TypeError
    ) as exc:

        print(
            "Weather API unavailable:",
            city,
            str(exc)
        )

        # Use saved data when the API fails.

        if (
            entry
            and 0 <= time.time() - entry["time"]
                <= MAX_CACHE_AGE
        ):

            print(
                "Using saved weather fallback:",
                city
            )

            return (

                entry["data"],

                entry["time"],

                True,

                True
            )

        raise

    fetched_at = time.time()

    entry = {

        "data": data,

        "time": fetched_at
    }

    with _cache_lock:

        _forecast_cache[city] = entry

        save_disk_cache(
            city,
            entry
        )

    return (

        data,

        fetched_at,

        False,

        False
    )


# ==========================================
# CURRENT WEATHER API ROUTE
# ==========================================

@app.route("/api/weather")
def weather():

    if not authenticated():

        return jsonify(
            error="Please log in"
        ), 401

    city = request.args.get(
        "city",
        "Cabadbaran"
    )

    if city not in CITIES:

        return jsonify(
            error="Unsupported city"
        ), 400

    fresh = (
        request.args.get("fresh") == "1"
    )

    should_log = (
        request.args.get("log", "1") != "0"
    )

    try:

        data, fetched_at, cached, stale = (
            fetch_forecast(
                city,
                fresh
            )
        )

        current = data["current"]

        api_condition = weather_class(
            current["weather_code"]
        )

        result = {

            "city": city,

            "current": current,

            "daily": data["daily"],

            "hourly": data["hourly"],

            "api_condition": api_condition,

            "model_available":
                model is not None,

            "feature_importance":
                get_feature_importance(),

            "cached": cached,

            "stale": stale,

            "fetched_at": int(fetched_at)
        }

        if model is not None:

            try:

                prediction_result = (
                    predict_weather(current)
                )

                result.update(
                    prediction_result
                )

                result["comparison"] = {

                    "ml_prediction":
                        result["prediction"],

                    "api_condition":
                        api_condition,

                    "match": (

                        result["prediction"]
                        == api_condition
                    )
                }

                if should_log and not cached:

                    log_history(

                        city,

                        result["prediction"],

                        result["confidence"],

                        api_condition
                    )

            except Exception as exc:

                result["model_available"] = False

                result["model_error"] = str(exc)

                app.logger.exception(
                    "Current ML prediction failed"
                )

        return jsonify(result)

    except Exception:

        app.logger.exception(
            "Current weather request failed"
        )

        return jsonify(

            error=(
                "Weather service unavailable. "
                "No usable saved weather data. "
                "Please try again."
            )

        ), 502


# ==========================================
# WHAT-IF MANUAL PREDICTION
# ==========================================

@app.route(
    "/api/predict",
    methods=["POST"]
)
def predict_manual():

    if not authenticated():

        return jsonify(
            error="Please log in"
        ), 401

    if model is None:

        return jsonify(
            error="ML model is not loaded"
        ), 503

    payload = request.get_json(
        silent=True
    )

    if not isinstance(payload, dict):

        return jsonify(
            error="Send the six values as JSON"
        ), 400

    values = {}

    for item in FEATURE_META:

        name = item["name"]

        try:

            number = float(
                payload.get(name)
            )

        except (
            TypeError,
            ValueError
        ):

            return jsonify(

                error=(
                    f"{item['label']} "
                    "must be a number"
                )

            ), 400

        if (

            not math.isfinite(number)

            or not item["min"]
                <= number
                <= item["max"]
        ):

            return jsonify(

                error=(

                    f"{item['label']} must be "

                    f"between {item['min']} "

                    f"and {item['max']} "

                    f"{item['unit']}"
                )

            ), 400

        values[name] = number

    try:

        return jsonify(
            predict_weather(values)
        )

    except Exception as exc:

        return jsonify(

            error=(
                "Prediction failed: "
                + str(exc)
            )

        ), 500


# ==========================================
# PREDICTION HISTORY API
# ==========================================

@app.route("/api/history")
def history():

    if not authenticated():

        return jsonify(
            error="Please log in"
        ), 401

    try:

        conn = _history_db()

        try:

            rows = _history_execute(
                conn,
                """
                SELECT ts, city, prediction, confidence, api_condition, matched
                FROM history
                ORDER BY id DESC LIMIT 20
                """
            ).fetchall()

            total, matched = _history_execute(
                conn,
                """
                SELECT COUNT(*), COALESCE(SUM(matched), 0)
                FROM history
                """
            ).fetchone()

        finally:

            conn.close()

    except Exception as exc:

        return jsonify(

            error=(
                "History unavailable: "
                + str(exc)
            )

        ), 500

    return jsonify(

        items=[

            {

                "ts": row[0],

                "city": row[1],

                "prediction": row[2],

                "confidence": row[3],

                "api_condition": row[4],

                "match": bool(row[5])
            }

            for row in rows
        ],

        total=total,

        agreement=(

            round(
                matched / total * 100,
                1
            )

            if total

            else None
        )
    )


# ==========================================
# CLEAR PREDICTION HISTORY
# ==========================================

@app.route(
    "/api/history/clear",
    methods=["POST"]
)
def history_clear():

    if not authenticated():

        return jsonify(
            error="Please log in"
        ), 401

    try:

        conn = _history_db()

        try:

            with conn:

                _history_execute(
                    conn,
                    "DELETE FROM history"
                )

        finally:

            conn.close()

    except Exception as exc:

        return jsonify(

            error=(
                "Could not clear history: "
                + str(exc)
            )

        ), 500

    return jsonify(ok=True)


# ==========================================
# FUTURE WEATHER FORECAST API
# ==========================================

@app.route("/api/future-forecast")
def future_forecast():

    if not authenticated():
        return jsonify(
            error="Please log in"
        ), 401

    city = request.args.get(
        "city",
        "Cabadbaran"
    )

    if city not in CITIES:
        return jsonify(
            error="Unsupported city"
        ), 400

    try:

        from live_forecast import get_future_forecast

        print(
            f"Generating future forecast: {city}",
            flush=True
        )

        result = get_future_forecast(city)

        # Compare ML predictions with Open-Meteo.

        try:

            api_data, _, _, stale = fetch_forecast(city)

            hourly = api_data["hourly"]

            lookup = dict(
                zip(
                    hourly["time"],
                    hourly["weather_code"]
                )
            )

            for item in result["forecasts"]:

                target = item["forecast_time"][:16]

                code = lookup.get(target)

                api_condition = (
                    weather_class(code)
                    if code is not None
                    else None
                )

                item["api_condition"] = api_condition

                item["api_match"] = (
                    item["prediction"] == api_condition
                    if api_condition is not None
                    else None
                )

            result["api_stale"] = stale

        except Exception:

            result["comparison_unavailable"] = True

            app.logger.exception(
                "Future API comparison unavailable"
            )

        print(
            f"Future forecast completed: {city}",
            flush=True
        )

        return jsonify(result)

    except Exception as e:

        print(
            "\n========== FUTURE FORECAST ERROR ==========",
            flush=True
        )

        print(f"City: {city}", flush=True)

        print(
            f"Error type: {type(e).__name__}",
            flush=True
        )

        print(
            f"Error message: {str(e)}",
            flush=True
        )

        app.logger.exception(
            "Future forecast failed"
        )

        print(
            "===========================================\n",
            flush=True
        )

        return jsonify(
            error=(
                "Future forecast unavailable. "
                "Please try again when weather data is available."
            )
        ), 502

# ==========================================
# FUTURE FORECAST PERFORMANCE
# ==========================================

@app.route("/api/forecast-performance")
def forecast_performance():

    if not authenticated():

        return jsonify(
            error="Please log in"
        ), 401

    folder = (

        BASE_DIR

        / "models_forecast_optimized"
    )

    try:

        metrics_path = (

            folder

            / "optimized_metrics.json"
        )

        importance_path = (

            folder

            / "feature_importance.json"
        )

        metrics = {}

        importance = {}

        if metrics_path.exists():

            metrics = json.loads(

                metrics_path.read_text(
                    encoding="utf-8-sig"
                )
            )

        if importance_path.exists():

            importance = json.loads(

                importance_path.read_text(
                    encoding="utf-8-sig"
                )
            )

        return jsonify({

            "metrics": metrics,

            "feature_importance":
                importance,

            "evaluation_type":
                "Validation"
        })

    except Exception:

        app.logger.exception(
            "Forecast performance unavailable"
        )

        return jsonify(

            error="Forecast metrics unavailable."

        ), 503


# ==========================================
# START APPLICATION
# KEEP THIS AT THE VERY BOTTOM
# ==========================================

# ==========================================
# FINAL FORECAST TEST PERFORMANCE API
# ==========================================

@app.route("/api/forecast-test-performance")
def forecast_test_performance():

    import json
    from pathlib import Path
    from flask import jsonify

    base_dir = Path(__file__).resolve().parent

    metrics_path = (
        base_dir
        / "models_forecast_optimized"
        / "final_test_metrics.json"
    )

    if not metrics_path.exists():

        return jsonify({
            "success": False,
            "error": "Final test metrics not found."
        }), 404

    try:

        with open(
            metrics_path,
            "r",
            encoding="utf-8-sig"
        ) as file:

            metrics = json.load(file)

        return jsonify({
            "success": True,
            "evaluation_type": "test",
            "metrics": metrics
        })

    except Exception as error:

        app.logger.exception(
            "Unable to load forecast test metrics"
        )

        return jsonify({
            "success": False,
            "error": "Unable to load test metrics."
        }), 500
    
if __name__ == "__main__":

    print("=" * 60)
    print("Starting PH Weather ML...")
    print("Dashboard: http://127.0.0.1:5000")
    print("Persistent weather cache enabled.")
    print("Offline weather fallback enabled.")
    print("Future forecasting routes registered.")
    print("=" * 60)

    app.run(

        host="127.0.0.1",

        port=5000,

        debug=False,

        threaded=True,

        use_reloader=False
    )