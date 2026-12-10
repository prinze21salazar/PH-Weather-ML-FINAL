
/* ==========================================
   PH WEATHER ML - DASHBOARD JAVASCRIPT
   ========================================== */

const $ = (id) => document.getElementById(id);

const icons = {
    "Clear": "☀️",
    "Mainly Clear": "🌤️",
    "Partly Cloudy": "⛅",
    "Cloudy": "☁️",
    "Drizzle": "🌦️",
    "Rainy": "🌧️",
    "Light Drizzle": "🌦️",
    "Moderate Drizzle": "🌦️",
    "Heavy Drizzle": "🌧️",
    "Light Rain": "🌧️",
    "Moderate Rain": "🌧️",
    "Heavy Rain": "🌧️",
    "Foggy": "🌫️",
    "Stormy": "⛈️",
    "Unknown": "🌦️"
};

function icon(condition) {
    return icons[condition] || "🌦️";
}


/* ==========================================
   WEATHER CLASSIFICATION
   ========================================== */

function weatherCode(code) {

    if (code === null || code === undefined) {
        return "Unknown";
    }

    const classes = {
        0: "Clear",
        1: "Partly Cloudy",
        2: "Partly Cloudy",
        3: "Cloudy",
        45: "Foggy",
        48: "Foggy",
        51: "Drizzle",
        53: "Drizzle",
        55: "Drizzle",
        56: "Drizzle",
        57: "Drizzle",
        61: "Rainy",
        63: "Rainy",
        65: "Rainy",
        66: "Rainy",
        67: "Rainy",
        80: "Rainy",
        81: "Rainy",
        82: "Rainy",
        95: "Stormy",
        96: "Stormy",
        99: "Stormy"
    };

    return classes[Number(code)] || "Unknown";
}


/* ==========================================
   DETAILED WEATHER DESCRIPTION
   ========================================== */

function detailedWeather(code) {

    const conditions = {
        0: "Clear Sky",
        1: "Mostly Sunny",
        2: "Partly Cloudy",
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
        return "🌦️";
    }

    code = Number(code);

    if (code === 0) {
        return Number(isDay) === 0 ? "🌙" : "☀️";
    }

    if ([1, 2].includes(code)) {
        return Number(isDay) === 0 ? "☁️" : "🌤️";
    }

    if (code === 3)
        return "☁️";

    if ([45, 48].includes(code))
        return "🌫️";

    if ([51, 53, 55, 56, 57].includes(code))
        return "🌦️";

    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
        return "🌧️";

    if ([71, 73, 75, 77, 85, 86].includes(code))
        return "❄️";

    if ([95, 96, 99].includes(code))
        return "⛈️";

    return "🌦️";
}


/* ==========================================
   DATE AND TIME FORMATTING
   ========================================== */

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

    // Open-Meteo timestamps use Philippine local time.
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
        `${Math.round(current.temperature_2m)}°C`;

    $("feels").textContent =
        `Feels like: ${Math.round(current.apparent_temperature)}°C`;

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


    // Detailed weather description from Open-Meteo.

    const code = current.weather_code;

    const condition =
        data.api_condition || weatherCode(code);

    const description = detailedWeather(code);

    $("condition").textContent =
        description === "Unknown"
            ? condition
            : description;


    // Display the correct weather icon.

    $("icon").textContent =
        description === "Unknown"
            ? icon(condition)
            : detailedIcon(code, current.is_day ?? 1);


    // Current precipitation estimate.

    const precipitation =
        current.precipitation ?? "N/A";

    const freshness =
        weatherDataAge(current.time);


    // Display API estimate separately from ML prediction.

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

    // Current Philippine weather timestamp.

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

        symbol.textContent =
            detailedIcon(
                code,
                hourly.is_day?.[index] ?? 1
            );

        symbol.title =
            detailedWeather(code);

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
            `${icon(label)} ${label}`;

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
        `Algorithm: ${data.model_name || "Five-Class Weather Classifier"}. ` +
        `Model probability is not verified real-world accuracy.`;

    container.appendChild(note);
}


/* ==========================================
   ML VS API WEATHER COMPARISON
   ========================================== */

function displayComparison(data) {

    const comparison = data.comparison;

    if (!comparison) {

        $("mlCompare").textContent =
            "Unavailable";

        $("apiCompare").textContent =
            data.api_condition || "Unavailable";

        $("mlCompareIcon").textContent =
            "—";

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

async function loadWeather(force = false) {

    const requestNumber = ++latestRequest;

    const city = $("city").value;

    const refreshButton = $("refresh");

    $("status").textContent =
        `Loading weather for ${city}...`;

    refreshButton.disabled = true;

    refreshButton.textContent =
        "Loading...";

    try {

        const response = await fetch(

            `/api/weather?city=${encodeURIComponent(city)}` +

            (force === true ? "&fresh=1" : ""),

            {
                cache: "no-store"
            }
        );

        const data = await response.json();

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


        // Notify existing dashboard scripts.

        document.dispatchEvent(

            new CustomEvent(
                "weather:loaded",
                {
                    detail: data
                }
            )
        );


        // Display active machine learning model.

        $("modelName").textContent =
            data.model_name || "ML Model";

        $("status").textContent = "";

    } catch (error) {

        if (requestNumber !== latestRequest) {
            return;
        }

        $("status").textContent =
            `Unable to load weather: ${error.message}`;

        console.error(
            "Weather API error:",
            error
        );

    } finally {

        if (requestNumber === latestRequest) {

            refreshButton.disabled = false;

            refreshButton.textContent =
                "↻ Refresh";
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
