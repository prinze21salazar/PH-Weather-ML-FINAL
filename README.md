# PH-Weather-ML
### Philippine Weather Condition Classification and Future Forecasting Using Machine Learning

A machine learning-based weather monitoring and forecasting system designed to classify current weather conditions and generate future weather predictions for locations in the Philippines.

## Project Overview

PH-Weather-ML uses weather data and trained machine learning models to analyze weather conditions and produce forecasts. The system provides a web-based interface where users can access weather information and view predicted conditions.

## Features

- Current weather monitoring
- Weather condition classification
- Machine learning-based future weather forecasting
- Multiple forecast horizons
- Web-based user interface
- Weather data integration using Open-Meteo

## Technologies Used

- Python
- Flask
- Scikit-learn
- HTML, CSS, and JavaScript
- Open-Meteo Weather API
- Machine Learning

## Machine Learning Models

The project includes trained machine learning models used for weather condition classification and future weather prediction.

## Project Structure

```text
PH-Weather-ML/
├── app.py
├── common.py
├── common_forecast.py
├── forecast_features.py
├── live_forecast.py
├── requirements.txt
├── models_forecast_optimized/
├── models_improved/
├── static/
└── templates/
```

## Installation and Local Setup

1. Clone this repository:

```bash
git clone YOUR_NEW_REPOSITORY_URL
```

2. Open the project directory:

```bash
cd PH-Weather-ML-FINAL
```

3. Create a virtual environment:

```bash
python -m venv venv
```

4. Activate the environment on Windows:

```bash
venv\Scripts\activate
```

5. Install dependencies:

```bash
pip install -r requirements.txt
```

6. Configure any required environment variables.

7. Run the application:

```bash
python app.py
```

8. Open your browser and visit:

```text
http://127.0.0.1:5000
```

## Weather Data Source

Weather data is obtained through the Open-Meteo API.

https://open-meteo.com/

## Documentation

Additional project documentation will be provided in the `docs/` directory.

## Project Status

This project is developed as an academic machine learning and web application project.

---

**PH-Weather-ML**  
Philippine Weather Condition Classification and Future Forecasting Using Machine Learning
