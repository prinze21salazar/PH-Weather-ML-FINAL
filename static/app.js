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

function icon(condition, isDay = 1) {

    if (Number(isDay) === 0) {

        if (condition === "Clear") {
            return "🌙";
        }

        if (condition === "Partly Cloudy") {
            return "☁️";
        }
    }

    return icons[condition] || "🌦️";
}


/* ==========================================
   WEATHER CLASSIFICATION
   ========================================== */

function weatherCode(code) {

    if (code === null || code === undefined) {
        return "Unknown";
    }

    code = Number(code);

    if (code === 0) return "Clear";

    if ([1, 2].includes(code))
        return "Partly Cloudy";

    if (code === 3)
        return "Cloudy";

    if ([45, 48].includes(code))
        return "Foggy";

    if ([95, 96, 99].includes(code))
        return "Stormy";

    if ([
        51, 53, 55, 56, 57,
        61, 63, 65, 66, 67,
        71, 73, 75, 77,
        80, 81, 82, 85, 86
    ].includes(code))
        return "Rainy";

    return "Unknown";
}


/* ==========================================
   DETAILED WEATHER DESCRIPTION
   ========================================== */

function detailedWeather(code, isDay = 1) {

    if (code === null || code === undefined) {
        return "Unknown";
    }

    code = Number(code);

    const night = Number(isDay) === 0;

    const conditions = {

        0: night ? "Clear Night" : "Clear Sky",

        1: night
            ? "Mostly Clear Night"
            : "Mostly Sunny",

        2: night
            ? "Partly Cloudy Night"
            : "Partly Cloudy",

        3: "Overcast",
        45: "Foggy",
        48: "Rime Fog",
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

    return conditions[code] || "Unknown";
}


/* ==========================================
   DETAILED WEATHER ICONS
   ========================================== */

function detailedIcon(code, isDay = 1) {

    if (code === null || code === undefined) {
        return "🌡️";
    }

    code = Number(code);

    const night = Number(isDay) === 0;

    if (code === 0) {
        return night ? "🌙" : "☀️";
    }

    if (code === 1) {
        return night ? "🌙" : "🌤️";
    }

    if (code === 2) {
        return night ? "☁️" : "🌤️";
    }

    if (code === 3) {
        return "☁️";
    }

    if ([45, 48].includes(code)) {
        return "🌫️";
    }

    if ([51, 53, 55, 56, 57].includes(code)) {
        return night ? "🌧️" : "🌦️";
    }

    if ([
        61, 63, 65, 66, 67,
        80, 81, 82
    ].includes(code)) {
        return "🌧️";
    }

    if ([
        71, 73, 75, 77, 85, 86
    ].includes(code)) {
        return "❄️";
    }

    if ([95, 96, 99].includes(code)) {
        return "⛈️";
    }

    return "🌡️";
}


/* ==========================================
   DAY AND NIGHT DETECTION
   ========================================== */

function resolveIsDay(isDay, time, daily = null) {

    // Use the Open-Meteo day/night indicator.

    if (
        isDay === 0 ||
        isDay === 1 ||
        isDay === "0" ||
        isDay === "1"
    ) {
        return Number(isDay);
    }

    if (!time) return 1;

    const date = String(time).slice(0, 10);

    // Use sunrise and sunset when available.

    if (daily && Array.isArray(daily.time)) {

        const index = daily.time.indexOf(date);

        if (index >= 0) {

            const sunrise = daily.sunrise?.[index];
            const sunset = daily.sunset?.[index];

            if (sunrise && sunset) {

                return time >= sunrise &&
                       time < sunset ? 1 : 0;
            }
        }
    }

    // Approximate fallback.

    const hour = Number(
        String(time).slice(11, 13)
    );

    if (!Number.isFinite(hour)) {
        return 1;
    }

    return hour >= 6 && hour < 18 ? 1 : 0;
}


/* ==========================================
   DATE AND TIME FORMATTING
   ========================================== */

function formatDay(dateString) {

    if (!dateString) return "N/A";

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

    if (!timeString || !timeString.includes("T")) {
        return "N/A";
    }

    const time = timeString.split("T")[1];

    const hour = Number(time.slice(0, 2));
    const minute = time.slice(3, 5);

    const suffix = hour >= 12 ? "PM" : "AM";
    const formattedHour = hour % 12 || 12;

    return `${formattedHour}:${minute} ${suffix}`;
}


/* ==========================================
   WEATHER DATA FRESHNESS
   ========================================== */

function weatherDataAge(timeString) {

    if (!timeString) {
        return "Data age unavailable";
    }

    const hasTimezone =
        /(?:Z|[+-]\d{2}:\d{2})$/i.test(timeString);

    const timestamp = new Date(
        hasTimezone
            ? timeString
            : timeString + "+08:00"
    );

    if (Number.isNaN(timestamp.getTime())) {
        return "Data age unavailable";
    }

    const minutes = Math.floor(
        (Date.now() - timestamp.getTime()) / 60000
    );

    if (minutes < 0) {
        return "Estimate timestamp is ahead of clock";
    }

    if (minutes === 0) {
        return "Data less than 1 minute old";
    }

    if (minutes < 60) {
        return `Data ${minutes} min old`;
    }

    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;

    return `Data ${hours} hr ${remaining} min old`;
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

if (darkToggle) {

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
}


/* ==========================================
   CURRENT WEATHER
   ========================================== */

function displayCurrentWeather(data) {

    const current = data.current;
    const daily = data.daily;

    $("cityName").textContent = data.city;

    $("temp").textContent =
        current.temperature_2m != null
            ? `${Math.round(current.temperature_2m)}°C`
            : "N/A";

    $("feels").textContent =
        current.apparent_temperature != null
            ? `Feels like: ${Math.round(current.apparent_temperature)}°C`
            : "Feels like: N/A";

    $("humidity").textContent =
        current.relative_humidity_2m ?? "N/A";

    $("wind").textContent =
        current.wind_speed_10m ?? "N/A";

    $("pressure").textContent =
        current.pressure_msl ?? "N/A";

    $("cloud").textContent =
        current.cloud_cover ?? "N/A";

    $("sunrise").textContent =
        daily.sunrise?.[0]?.split("T")[1] || "N/A";

    $("sunset").textContent =
        daily.sunset?.[0]?.split("T")[1] || "N/A";

    // Weather classification from Open-Meteo.

    const code = current.weather_code;

    const condition =
        data.api_condition || weatherCode(code);

    // Determine daytime or nighttime.

    const isDay = resolveIsDay(
        current.is_day,
        current.time,
        daily
    );

    // Correct weather description.

    const description = detailedWeather(
        code,
        isDay
    );

    $("condition").textContent =
        description === "Unknown"
            ? condition
            : description;

    // Correct weather icon.

    $("icon").textContent =
        description === "Unknown"
            ? icon(condition, isDay)
            : detailedIcon(code, isDay);

    // Current precipitation estimate.

    const precipitation =
        current.precipitation ?? "N/A";

    const freshness =
        weatherDataAge(current.time);

    // Display API estimate separately from ML.

    if (data.model_available && data.prediction) {

        $("ml").textContent =
            `Open-Meteo estimate | ` +
            `Precipitation: ${precipitation} mm | ` +
            `ML: ${data.prediction} ` +
            `(${data.confidence}% model score) | ` +
            freshness;

    } else {

        $("ml").textContent =
            `Open-Meteo estimate | ` +
            `Precipitation: ${precipitation} mm | ` +
            `ML unavailable | ` +
            freshness;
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

        const code = daily.weather_code[index];

        const minimum = Math.round(
            daily.temperature_2m_min[index]
        );

        const maximum = Math.round(
            daily.temperature_2m_max[index]
        );

        const row = document.createElement("div");

        const dateElement =
            document.createElement("span");

        dateElement.textContent =
            `${detailedIcon(code)} ${formatDay(date)}`;

        dateElement.title =
            detailedWeather(code);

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

    const currentTime = data.current.time;

    let count = 0;

    hourly.time.forEach((time, index) => {

        if (time < currentTime || count >= 8) {
            return;
        }

        count++;

        const code = hourly.weather_code[index];

        const temperature = Math.round(
            hourly.temperature_2m[index]
        );

        const windSpeed =
            hourly.wind_speed_10m[index];

        const card =
            document.createElement("div");

        card.className = "hour";

        const timeElement =
            document.createElement("b");

        timeElement.textContent =
            formatHour(time);

        const symbol =
            document.createElement("div");

        symbol.className = "symbol";

        // Determine correct daytime/nighttime icon.

        const isDay = resolveIsDay(
            hourly.is_day?.[index],
            time,
            data.daily
        );

        symbol.textContent =
            detailedIcon(code, isDay);

        symbol.title =
            detailedWeather(code, isDay);

        const temperatureElement =
            document.createElement("b");

        temperatureElement.textContent =
            `${temperature}°C`;

        const windElement =
            document.createElement("p");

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
   ML PREDICTION PROBABILITY CHART
   ========================================== */

function displayProbabilities(data) {

    const container = $("probabilityChart");

    container.replaceChildren();

    const probabilities =
        data.class_probabilities;

    if (!probabilities) {

        container.textContent =
            "ML probability data is unavailable.";

        return;
    }

    const isDay = resolveIsDay(
        data.current?.is_day,
        data.current?.time,
        data.daily
    );

    const entries = Object.entries(probabilities)
        .sort((a, b) => b[1] - a[1]);

    entries.forEach(([label, value]) => {

        const percentage = Number(value);

        const row =
            document.createElement("div");

        row.className = "ml-bar-row";

        const heading =
            document.createElement("div");

        heading.className = "ml-bar-heading";

        const name =
            document.createElement("span");

        name.textContent =
            `${icon(label, isDay)} ${label}`;

        const score =
            document.createElement("strong");

        score.textContent =
            `${percentage.toFixed(1)}%`;

        heading.append(name, score);

        const track =
            document.createElement("div");

        track.className = "ml-bar-track";

        const fill =
            document.createElement("div");

        fill.className = "ml-bar-fill";

        if (label === data.prediction) {

            fill.classList.add(
                "ml-bar-selected"
            );

            row.classList.add(
                "ml-selected-row"
            );
        }

        fill.style.width =
            `${Math.max(0, Math.min(100, percentage))}%`;

        track.appendChild(fill);

        row.append(heading, track);

        container.appendChild(row);

    });

    const note =
        document.createElement("p");

    note.className = "ml-chart-note";

    note.textContent =
        `Selected class: ${data.prediction}. ` +
        `Algorithm: ${data.model_name || "Histogram Gradient Boosting"}. ` +
        `Model probability is not verified real-world accuracy.`;

    container.appendChild(note);
}


/* ==========================================
   ML VS API WEATHER COMPARISON
   ========================================== */

function displayComparison(data) {

    const comparison = data.comparison;

    const isDay = resolveIsDay(
        data.current?.is_day,
        data.current?.time,
        data.daily
    );

    if (!comparison) {

        $("mlCompare").textContent =
            "Unavailable";

        $("apiCompare").textContent =
            data.api_condition || "Unavailable";

        $("mlCompareIcon").textContent =
            "—";

        $("apiCompareIcon").textContent =
            icon(data.api_condition, isDay);

        $("comparisonResult").textContent =
            "The ML model is unavailable.";

        $("comparisonResult").className =
            "comparison-result";

        return;
    }

    $("mlCompare").textContent =
        comparison.ml_prediction || "Unavailable";

    $("apiCompare").textContent =
        comparison.api_condition || "Unknown";

    $("mlCompareIcon").textContent =
        icon(comparison.ml_prediction, isDay);

    $("apiCompareIcon").textContent =
        icon(comparison.api_condition, isDay);

    const result = $("comparisonResult");

    if (comparison.match === true) {

        result.textContent =
            "✓ Agreement: ML and Open-Meteo show the same class.";

        result.className =
            "comparison-result comparison-match";

    } else if (comparison.match === false) {

        result.textContent =
            "Different classifications: ML and Open-Meteo disagree.";

        result.className =
            "comparison-result comparison-different";

    } else {

        result.textContent =
            "Comparison unavailable.";

        result.className =
            "comparison-result";
    }
}


/* ==========================================
   PERMUTATION FEATURE IMPORTANCE
   HISTOGRAM GRADIENT BOOSTING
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

    const maximum = Math.max(
        ...features.map(
            item => Math.abs(Number(item.importance))
        ),
        0
    );

    features.forEach((feature, index) => {

        const importance =
            Number(feature.importance);

        const row =
            document.createElement("div");

        row.className = "ml-bar-row";

        const heading =
            document.createElement("div");

        heading.className = "ml-bar-heading";

        const name =
            document.createElement("span");

        name.textContent =
            `${index + 1}. ${feature.name || feature.feature}`;

        const score =
            document.createElement("strong");

        score.textContent =
            `${importance.toFixed(2)} pp`;

        heading.append(name, score);

        const track =
            document.createElement("div");

        track.className = "ml-bar-track";

        const fill =
            document.createElement("div");

        fill.className = "ml-bar-fill";

        if (index === 0) {

            fill.classList.add(
                "ml-bar-selected"
            );
        }

        fill.style.width = maximum > 0
            ? `${Math.abs(importance) / maximum * 100}%`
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

let weatherController = null;

async function loadWeather(force = false) {

    const requestNumber = ++latestRequest;

    const city = $("city").value;

    const refreshButton = $("refresh");

    const weatherStatus = $("status");

    // Cancel the previous browser request.

    if (weatherController) {
        weatherController.abort();
    }

    const controller = new AbortController();

    weatherController = controller;

    let timedOut = false;

    const timeout = setTimeout(function () {

        timedOut = true;
        controller.abort();

    }, 180000);

    weatherStatus.style.color = "";

    weatherStatus.textContent =
        `Loading weather for ${city}...`;

    refreshButton.disabled = true;

    refreshButton.textContent =
        "Loading...";

    try {

        const response = await fetch(

            `/api/weather?city=${encodeURIComponent(city)}` +

            (force === true ? "&fresh=1" : ""),

            {
                cache: "no-store",
                signal: controller.signal
            }
        );

        let data;

        try {

            data = await response.json();

        } catch {

            throw new Error(
                "Invalid server response. HTTP " +
                response.status
            );
        }

        if (!response.ok) {

            throw new Error(
                data.error || "Weather request failed"
            );
        }

        // Ignore older requests.

        if (requestNumber !== latestRequest) {
            return;
        }

        // Validate weather data.

        if (!data.current || !data.daily || !data.hourly) {

            throw new Error(
                "Incomplete weather data received."
            );
        }

        // Display current weather and forecasts.

        displayCurrentWeather(data);

        displayFiveDayForecast(data);

        displayHourlyForecast(data);

        // Display machine learning results.

        displayProbabilities(data);

        displayComparison(data);

        displayFeatureImportance(data);

        // Display active machine learning model.

        const activeModel =
            data.model_name ||
            "Histogram Gradient Boosting";

        $("modelName").textContent = activeModel;

        const comparisonModel =
            $("comparisonModelName");

        if (comparisonModel) {

            comparisonModel.textContent =
                activeModel;
        }

        // Display weather connection status.

        if (data.api_stale === true) {

            weatherStatus.textContent =
                "Cached weather data - live connection unavailable.";

            weatherStatus.style.color = "#e5ad52";

        } else if (data.api_stale === false) {

            weatherStatus.textContent =
                "Weather API connected";

            weatherStatus.style.color = "#a6e326";

        } else {

            weatherStatus.textContent =
                "Weather data loaded";

            weatherStatus.style.color = "#a6e326";
        }

        // Notify existing dashboard scripts.
        // Required by buttons.js and insights.js.

        document.dispatchEvent(

            new CustomEvent(
                "weather:loaded",
                {
                    detail: data
                }
            )
        );

    } catch (error) {

        if (requestNumber !== latestRequest) {
            return;
        }

        weatherStatus.style.color = "#ff9292";

        if (timedOut) {

            weatherStatus.textContent =
                "Weather request timed out. Please refresh again.";

        } else {

            weatherStatus.textContent =
                `Weather request failed: ${error.message}`;
        }

        console.error(
            "Weather API error:",
            error
        );

    } finally {

        clearTimeout(timeout);

        if (requestNumber === latestRequest) {

            refreshButton.disabled = false;

            refreshButton.textContent =
                "↻ Refresh";

            weatherController = null;
        }
    }
}


/* ==========================================
   DASHBOARD EVENTS
   ========================================== */

$("refresh").addEventListener(
    "click",
    () => loadWeather(true)
);

$("city").addEventListener(
    "change",
    () => loadWeather()
);


/* ==========================================
   INITIAL WEATHER LOAD
   ========================================== */

loadWeather();