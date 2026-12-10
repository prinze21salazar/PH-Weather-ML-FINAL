document.addEventListener("DOMContentLoaded", function () {

    const cards = document.getElementById("futureCards");
    const status = document.getElementById("futureStatus");
    const note = document.getElementById("futureNote");
    const refresh = document.getElementById("futureRefresh");

    if (!cards || !status || !refresh) return;

    const citySelect =
        document.getElementById("city") ||
        document.getElementById("citySelect") ||
        document.querySelector("select");

    const icons = {
        "Clear": "☀️",
        "Partly Cloudy": "🌤️",
        "Cloudy": "☁️",
        "Rainy": "🌧️"
    };

    const algorithmNames = {
        "HGB_Unbalanced": "HGB Unbalanced",
        "HGB_Optimized": "HGB Optimized",
        "Random_Forest": "Random Forest"
    };

    let activeRequest = null;
    let lastCity = "";

    // ==========================================
    // 1. GET SELECTED CITY
    // ==========================================

    function getCity() {

        if (!citySelect) {
            return "Cabadbaran";
        }

        return citySelect.value
            .trim()
            .replace(/,\s*Philippines$/i, "")
            .trim() || "Cabadbaran";
    }

    // ==========================================
    // 2. PHILIPPINE TIME FORMAT
    // ==========================================

    function parseTime(value) {

        if (!value) return null;

        const text = String(value);

        const localValue =
            /(?:Z|[+-]\d{2}:\d{2})$/.test(text)
                ? text
                : text + "+08:00";

        const date = new Date(localValue);

        return Number.isNaN(date.getTime())
            ? null
            : date;
    }

    function formatTime(value) {

        const date = parseTime(value);

        if (!date) return value || "--";

        return date.toLocaleString("en-PH", {
            timeZone: "Asia/Manila",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        });
    }

    // ==========================================
    // 3. DAY AND NIGHT WEATHER ICONS
    // ==========================================

    function getIcon(condition, time) {

        const date = parseTime(time);

        if (!date) {
            return icons[condition] || "🌡️";
        }

        const hour = Number(
            new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Manila",
                hour: "2-digit",
                hourCycle: "h23"
            }).format(date)
        );

        const night = hour >= 18 || hour < 6;

        if (night && condition === "Clear") {
            return "🌙";
        }

        if (night && condition === "Partly Cloudy") {
            return "☁️";
        }

        return icons[condition] || "🌡️";
    }

    // ==========================================
    // 4. HTML ELEMENT HELPER
    // ==========================================

    function element(tag, className, text) {

        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    }

    function validNumber(value) {

        return value !== null &&
            value !== undefined &&
            value !== "" &&
            Number.isFinite(Number(value));
    }

    function formatPercent(value, digits = 2) {

        return validNumber(value)
            ? Number(value).toFixed(digits) + "%"
            : "N/A";
    }

    // ==========================================
    // 5. HISTORICAL TEST PERFORMANCE
    // ==========================================

    function renderTestPerformance(performance) {

        const container = element(
            "div",
            "future-reliability"
        );

        container.appendChild(
            element(
                "div",
                "future-reliability-label",
                "Historical Test Accuracy"
            )
        );

        if (
            !performance ||
            !validNumber(performance.test_accuracy)
        ) {

            container.appendChild(
                element(
                    "div",
                    "future-reliability-note",
                    "Historical test results unavailable."
                )
            );

            return container;
        }

        const accuracy = Math.max(
            0,
            Math.min(
                100,
                Number(performance.test_accuracy)
            )
        );

        let color;
        let category;
        let categoryClass;

        if (accuracy >= 70) {

            color = "#a6e326";
            category = "Moderate performance";

            categoryClass =
                "future-reliability-moderate";

        } else if (accuracy >= 55) {

            color = "#e5ad52";
            category = "Limited performance";

            categoryClass =
                "future-reliability-limited";

        } else {

            color = "#ff9292";
            category = "Experimental forecast";

            categoryClass =
                "future-reliability-experimental";
        }

        const value = element(
            "div",
            "future-reliability-value " +
            categoryClass,
            accuracy.toFixed(2) + "%"
        );

        const track = element(
            "div",
            "future-reliability-track"
        );

        const fill = element(
            "div",
            "future-reliability-fill"
        );

        fill.style.width = accuracy + "%";
        fill.style.backgroundColor = color;

        track.appendChild(fill);

        const categoryText = element(
            "div",
            "future-reliability-note " +
            categoryClass,
            category
        );

        const metrics = element(
            "div",
            "future-reliability-metrics"
        );

        metrics.append(

            element(
                "div",
                "",
                "Macro F1: " +
                formatPercent(performance.macro_f1)
            ),

            element(
                "div",
                "",
                "Rainy Recall: " +
                formatPercent(performance.rainy_recall)
            ),

            element(
                "div",
                "",
                "Test Records: " +
                (
                    validNumber(performance.test_records)
                        ? Number(
                            performance.test_records
                        ).toLocaleString()
                        : "N/A"
                )
            )
        );

        const warning = element(
            "div",
            "future-reliability-note",
            "Historical accuracy is not the probability " +
            "that this individual forecast is correct."
        );

        container.append(
            value,
            track,
            categoryText,
            metrics,
            warning
        );

        return container;
    }

    // ==========================================
    // 6. RENDER FUTURE FORECAST CARD
    // ==========================================

    function renderForecast(item) {

        const hasScore = validNumber(item.model_score);

        const safeScore = hasScore
            ? Math.max(
                0,
                Math.min(100, Number(item.model_score))
            )
            : 0;

        const card = element(
            "div",
            "future-card"
        );

        card.append(

            element(
                "h3",
                "",
                `Next ${item.horizon} Hour${
                    item.horizon === 1 ? "" : "s"
                }`
            ),

            element(
                "div",
                "future-time",
                formatTime(item.forecast_time)
            ),

            element(
                "div",
                "future-icon",
                getIcon(
                    item.prediction,
                    item.forecast_time
                )
            ),

            element(
                "h3",
                "future-condition",
                item.prediction || "Unavailable"
            ),

            element(
                "div",
                "future-score",
                hasScore
                    ? safeScore.toFixed(1) + "%"
                    : "N/A"
            ),

            element(
                "div",
                "future-small",
                "Model score"
            )
        );

        const track = element(
            "div",
            "future-track"
        );

        const bar = element(
            "div",
            "future-bar"
        );

        bar.style.width = safeScore + "%";

        track.appendChild(bar);

        card.appendChild(track);

        card.append(

            element(
                "div",
                "future-algorithm",
                algorithmNames[item.algorithm] ||
                item.algorithm ||
                "Unknown model"
            ),

            element(
                "div",
                "future-api",
                "Open-Meteo: " +
                (item.api_condition || "Unavailable")
            )
        );

        const matchText =
            item.api_match === true
                ? "✓ Agreement"
                : item.api_match === false
                    ? "✗ Different prediction"
                    : "Comparison unavailable";

        const matchClass =
            item.api_match === true
                ? "future-match"
                : item.api_match === false
                    ? "future-different"
                    : "future-small";

        card.appendChild(
            element(
                "div",
                matchClass,
                matchText
            )
        );

        // Historical test performance section

        card.appendChild(
            renderTestPerformance(
                item.test_performance
            )
        );

        return card;
    }

    // ==========================================
    // 7. LOAD FUTURE FORECAST FROM FLASK
    // ==========================================

    async function loadFuture() {

        const city = getCity();

        lastCity = city;

        if (activeRequest) {
            activeRequest.abort();
        }

        const controller = new AbortController();

        activeRequest = controller;

        refresh.disabled = true;
        refresh.textContent = "Loading...";

        status.style.color = "";

        status.textContent =
            "Loading future predictions for " +
            city + "...";

        cards.replaceChildren();

        let timedOut = false;

        const timeout = setTimeout(function () {

            timedOut = true;
            controller.abort();

        }, 180000);

        try {

            const response = await fetch(

                "/api/future-forecast?city=" +
                encodeURIComponent(city),

                {
                    signal: controller.signal,
                    cache: "no-store"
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
                    data.error ||
                    "HTTP " + response.status
                );
            }

            if (activeRequest !== controller) {
                return;
            }

            if (
                !Array.isArray(data.forecasts) ||
                data.forecasts.length === 0
            ) {

                throw new Error(
                    data.error ||
                    "Forecast data is unavailable."
                );
            }

            const forecasts = [
                ...data.forecasts
            ].sort(
                (a, b) => a.horizon - b.horizon
            );

            forecasts.forEach(function (item) {

                cards.appendChild(
                    renderForecast(item)
                );

            });

            status.textContent =
                data.city +
                " | Forecast issued: " +
                formatTime(data.forecast_issue_time) +
                " (PH Time)";

            if (data.api_stale === true) {

                status.textContent +=
                    " | Using cached weather data";

                status.style.color = "#e5ad52";

            } else {

                status.textContent +=
                    " | Forecast loaded";

                status.style.color = "#a6e326";
            }

            if (note) {

                note.textContent =

                    (
                        data.note ||
                        "Experimental weather forecasts."
                    ) +

                    " Historical test accuracy is based " +
                    "on historical reference labels. " +

                    "Agreement with Open-Meteo does not " +
                    "prove real-world accuracy. " +

                    "Not an official PAGASA advisory.";
            }

        } catch (error) {

            if (activeRequest !== controller) {
                return;
            }

            status.style.color = "#ff9292";

            if (timedOut) {

                status.textContent =
                    "Weather request timed out. " +
                    "Please try refreshing again.";

            } else {

                status.textContent =
                    "Future forecast error: " +
                    error.message;
            }

            console.error(
                "Future forecast error:",
                error
            );

        } finally {

            clearTimeout(timeout);

            if (activeRequest === controller) {

                refresh.disabled = false;

                refresh.textContent =
                    "↻ Refresh Prediction";

                activeRequest = null;
            }
        }
    }

    // ==========================================
    // 8. DASHBOARD EVENTS
    // ==========================================

    refresh.addEventListener(
        "click",
        loadFuture
    );

    if (citySelect) {

        citySelect.addEventListener(
            "change",
            loadFuture
        );
    }

    // Detect Prev, Next and Random City changes.

    setInterval(function () {

        if (getCity() !== lastCity) {

            loadFuture();
        }

    }, 1000);

    // Refresh forecasts every five minutes.

    setInterval(function () {

        if (!activeRequest) {

            loadFuture();
        }

    }, 300000);

    // Initial forecast loading.

    loadFuture();

});