
/* ==========================================
   PH WEATHER ML - DASHBOARD JAVASCRIPT
   ========================================== */

const $ = (id) => document.getElementById(id);

const icons = {
    "Clear": "☀️",
    "Partly Cloudy": "🌤️",
    "Cloudy": "☁️",
    "Foggy": "🌫️",
    "Rainy": "🌧️",
    "Stormy": "⛈️"
};

function icon(condition) {
    return icons[condition] || "🌦️";
}

function weatherCode(code) {
   function detailedWeather(code) {
    const descriptions = {
        0: "Clear Sky",
        1: "Mainly Clear",
        2: "Partly Cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Depositing Rime Fog",
        51: "Light Drizzle",
        53: "Moderate Drizzle",
        55: "Heavy Drizzle",
        56: "Light Freezing Drizzle",
        57: "Heavy Freezing Drizzle",
        61: "Light Rain",
        63: "Moderate Rain",
        65: "Heavy Rain",
        66: "Light Freezing Rain",
        67: "Heavy Freezing Rain",
        71: "Light Snow",
        73: "Moderate Snow",
        75: "Heavy Snow",
        77: "Snow Grains",
        80: "Light Rain Showers",
        81: "Moderate Rain Showers",
        82: "Heavy Rain Showers",
        85: "Light Snow Showers",
        86: "Heavy Snow Showers",
        95: "Thunderstorm",
        96: "Thunderstorm with Hail",
        99: "Thunderstorm with Heavy Hail"
    };

    return descriptions[code] || "Unknown";
}
}

function formatDay(dateString) {
    const [year, month, day] = dateString
        .split("-")
        .map(Number);

    const date = new Date(
        Date.UTC(year, month - 1, day)
    );

    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "UTC",
        weekday: "short",
        month: "short",
        day: "numeric"
    }).format(date);
}

function formatHour(timeString) {
    const hour = Number(
        timeString.split("T")[1].slice(0, 2)
    );

    const suffix = hour >= 12 ? "PM" : "AM";
    const formattedHour = hour % 12 || 12;

    return `${formattedHour}:00 ${suffix}`;
}


/* ==========================================
   PHILIPPINE CLOCK
   ========================================== */

function updateClock() {
    const now = new Date();

    $("clock").textContent = new Intl.DateTimeFormat(
        "en-PH",
        {
            timeZone: "Asia/Manila",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }
    ).format(now);

    $("date").textContent = new Intl.DateTimeFormat(
        "en-PH",
        {
            timeZone: "Asia/Manila",
            weekday: "long",
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    ).format(now);
}

updateClock();
setInterval(updateClock, 10000);


/* ==========================================
   DARK MODE
   ========================================== */

const darkToggle = $("dark");

document.body.classList.toggle(
    "dark",
    darkToggle.checked
);

darkToggle.addEventListener("change", function () {
    document.body.classList.toggle(
        "dark",
        this.checked
    );
});


/* ==========================================
   CURRENT WEATHER
   ========================================== */

function displayCurrentWeather(data) {
    const current = data.current;
    const daily = data.daily;

    $("cityName").textContent = data.city;

    $("temp").textContent =
        `${Math.round(current.temperature_2m)}°C`;

    $("feels").textContent =
        `Feels like: ${Math.round(current.apparent_temperature)}°C`;

    $("humidity").textContent =
        current.relative_humidity_2m;

    $("wind").textContent =
        current.wind_speed_10m;

    $("pressure").textContent =
        current.pressure_msl;

    $("cloud").textContent =
        current.cloud_cover;

    $("sunrise").textContent =
        daily.sunrise[0].split("T")[1];

    $("sunset").textContent =
        daily.sunset[0].split("T")[1];

   const condition = data.api_condition || "Unknown";

$("condition").textContent = condition;
$("icon").textContent = icon(condition);

$("icon").textContent =
    [51, 53, 55].includes(current.weather_code)
        ? "🌦️"
        : icon(condition);
if (data.model_available && data.prediction) {
    $("ml").textContent =
        `Open-Meteo estimate | Precipitation: ${
    current.precipitation ?? "N/A"
} mm | ML: ${data.prediction} (${data.confidence}% model score)`;
} else {
    $("ml").textContent =
        "Open-Meteo estimate | ML unavailable";
}
}


/* ==========================================
   FIVE-DAY FORECAST
   ========================================== */

function displayFiveDayForecast(data) {
    const container = $("days");
    const daily = data.daily;

    container.replaceChildren();

    daily.time.forEach((date, index) => {
        const condition = weatherCode(
            daily.weather_code[index]
        );

        const minimum = Math.round(
            daily.temperature_2m_min[index]
        );

        const maximum = Math.round(
            daily.temperature_2m_max[index]
        );

        const row = document.createElement("div");

        const dateElement = document.createElement("span");
        dateElement.textContent =
            `${icon(condition)} ${formatDay(date)}`;

        const temperatureElement =
            document.createElement("strong");

        temperatureElement.textContent =
            `${minimum}° – ${maximum}°C`;

        row.append(
            dateElement,
            temperatureElement
        );

        container.appendChild(row);
    });
}


/* ==========================================
   HOURLY FORECAST
   ========================================== */

function displayHourlyForecast(data) {
    const container = $("hours");
    const hourly = data.hourly;

    container.replaceChildren();

    // Both timestamps are local Asia/Manila ISO strings.
    const currentTime = data.current.time;

    let count = 0;

    hourly.time.forEach((time, index) => {
        if (time < currentTime || count >= 8) {
            return;
        }

        count++;

        const condition = weatherCode(
            hourly.weather_code[index]
        );

        const temperature = Math.round(
            hourly.temperature_2m[index]
        );

        const windSpeed =
            hourly.wind_speed_10m[index];

        const card = document.createElement("div");
        card.className = "hour";

        const timeElement = document.createElement("b");
        timeElement.textContent = formatHour(time);

        const symbol = document.createElement("div");
        symbol.className = "symbol";
        symbol.textContent = icon(condition);

        const temperatureElement =
            document.createElement("b");

        temperatureElement.textContent =
            `${temperature}°C`;

        const windElement = document.createElement("p");
        windElement.textContent =
            `${windSpeed} km/h`;

        card.append(
            timeElement,
            symbol,
            temperatureElement,
            windElement
        );

        container.appendChild(card);
    });
}


/* ==========================================
   NEW FEATURE 1:
   ML PREDICTION PROBABILITY CHART
   ========================================== */

function displayProbabilities(data) {
    const container = $("probabilityChart");
    container.replaceChildren();

    const probabilities = data.class_probabilities;

    if (!probabilities) {
        container.textContent =
            "ML probability data is unavailable.";
        return;
    }

    const entries = Object.entries(probabilities)
        .sort((a, b) => b[1] - a[1]);

    entries.forEach(([label, value]) => {
        const percentage = Number(value);

        const row = document.createElement("div");
        row.className = "ml-bar-row";

        const heading = document.createElement("div");
        heading.className = "ml-bar-heading";

        const name = document.createElement("span");
        name.textContent = `${icon(label)} ${label}`;

        const score = document.createElement("strong");
        score.textContent = `${percentage.toFixed(1)}%`;

        heading.append(name, score);

        const track = document.createElement("div");
        track.className = "ml-bar-track";

        const fill = document.createElement("div");
        fill.className = "ml-bar-fill";

        if (label === data.prediction) {
            fill.classList.add("ml-bar-selected");
            row.classList.add("ml-selected-row");
        }

        fill.style.width =
            `${Math.max(0, Math.min(100, percentage))}%`;

        track.appendChild(fill);
        row.append(heading, track);

        container.appendChild(row);
    });

    const note = document.createElement("p");
    note.className = "ml-chart-note";

    note.textContent =
        `Selected class: ${data.prediction}. ` +
        `Rainy threshold: ${data.rainy_threshold ?? "default"}.`;

    container.appendChild(note);
}


/* ==========================================
   NEW FEATURE 2:
   ML VS API WEATHER COMPARISON
   ========================================== */

function displayComparison(data) {
    const comparison = data.comparison;

    if (!comparison) {
        $("mlCompare").textContent = "Unavailable";
        $("apiCompare").textContent =
            data.api_condition || "Unavailable";

        $("mlCompareIcon").textContent = "—";
        $("apiCompareIcon").textContent =
            icon(data.api_condition);

        $("comparisonResult").textContent =
            "The ML model is unavailable.";

        $("comparisonResult").className =
            "comparison-result";

        return;
    }

    $("mlCompare").textContent =
        comparison.ml_prediction;

    $("apiCompare").textContent =
        comparison.api_condition || "Unknown";

    $("mlCompareIcon").textContent =
        icon(comparison.ml_prediction);

    $("apiCompareIcon").textContent =
        icon(comparison.api_condition);

    const result = $("comparisonResult");

    if (comparison.match) {
        result.textContent =
            "✓ Agreement: ML and Open-Meteo show the same class.";

        result.className =
            "comparison-result comparison-match";
    } else {
        result.textContent =
            "Different classifications: ML and Open-Meteo disagree.";

        result.className =
            "comparison-result comparison-different";
    }
}


/* ==========================================
   NEW FEATURE 3:
   RANDOM FOREST FEATURE IMPORTANCE
   ========================================== */

function displayFeatureImportance(data) {
    const container = $("featureImportance");
    container.replaceChildren();

    const features = data.feature_importance;

    if (!features || features.length === 0) {
        container.textContent =
            "Feature importance is unavailable.";
        return;
    }

    // Scale bars relative to the largest feature.
    const maximum = Math.max(
        ...features.map(item => Number(item.importance)),
        0
    );

    features.forEach((feature, index) => {
        const importance = Number(
            feature.importance
        );

        const row = document.createElement("div");
        row.className = "ml-bar-row";

        const heading = document.createElement("div");
        heading.className = "ml-bar-heading";

        const name = document.createElement("span");
        name.textContent =
            `${index + 1}. ${feature.name}`;

        const score = document.createElement("strong");
        score.textContent =
            `${importance.toFixed(2)}%`;

        heading.append(name, score);

        const track = document.createElement("div");
        track.className = "ml-bar-track";

        const fill = document.createElement("div");
        fill.className = "ml-bar-fill";

        if (index === 0) {
            fill.classList.add("ml-bar-selected");
        }

        fill.style.width = maximum > 0
            ? `${(importance / maximum) * 100}%`
            : "0%";

        track.appendChild(fill);
        row.append(heading, track);

        container.appendChild(row);
    });
}


/* ==========================================
   LOAD WEATHER FROM FLASK
   ========================================== */

let latestRequest = 0;

async function loadWeather(force = false) {
    const requestNumber = ++latestRequest;
    const city = $("city").value;
    const refreshButton = $("refresh");

    $("status").textContent =
        `Loading weather for ${city}...`;

    refreshButton.disabled = true;
    refreshButton.textContent = "Loading...";

    try {
        const response = await fetch(
            `/api/weather?city=${encodeURIComponent(city)}` +
            (force === true ? "&fresh=1" : "")
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Weather request failed"
            );
        }

        // Ignore responses from older city selections.
        if (requestNumber !== latestRequest) {
            return;
        }

        displayCurrentWeather(data);
        displayFiveDayForecast(data);
        displayHourlyForecast(data);

        displayProbabilities(data);
        displayComparison(data);
        displayFeatureImportance(data);

        document.dispatchEvent(
            new CustomEvent("weather:loaded", { detail: data })
        );

        $("modelName").textContent =
            data.model_name || "ML Model";

        $("status").textContent = "";

    } catch (error) {
        if (requestNumber !== latestRequest) {
            return;
        }

        $("status").textContent =
            `Unable to load weather: ${error.message}`;

        console.error("Weather API error:", error);

    } finally {
        if (requestNumber === latestRequest) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }
    }
}


/* ==========================================
   EVENTS
   ========================================== */

$("refresh").addEventListener(
    "click",
    () => loadWeather(true)
);

$("city").addEventListener(
    "change",
    () => loadWeather()
);

loadWeather();
