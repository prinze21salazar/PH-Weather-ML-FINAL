
from common import CITIES, weather_class

BASE_FEATURES = [
    "temperature_2m",
    "relative_humidity_2m",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
    "cloud_cover"
]

CLASSES = [
    "Clear",
    "Partly Cloudy",
    "Cloudy",
    "Rainy"
]

HORIZONS = [1, 3, 6, 12, 24]

LAGS = [1, 3, 6, 12, 24]

TREND_FEATURES = [
    "temperature_2m",
    "relative_humidity_2m",
    "pressure_msl",
    "cloud_cover"
]

ROLLING_WINDOWS = [3, 6, 12, 24]

TIMEZONE = "Asia/Manila"

DATASET_PATH = "data/philippines_weather.csv"

FORECAST_DATASET = (
    "data/philippines_weather_forecast.csv"
)

MODEL_FOLDER = "models_forecast"
