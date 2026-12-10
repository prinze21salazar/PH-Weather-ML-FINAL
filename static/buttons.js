/* ==========================================
   QUICK ACTION BUTTONS (v2)
   Uses functions from app.js (loaded first)
   ========================================== */

(() => {
    const $ = (id) => document.getElementById(id);

    let unit = "C";
    let last = null;          // latest /api/weather response
    let autoTimer = setInterval(() => {
    $("refresh").click();
}, 300000);

$("autoBtn").textContent =
    "⏱ Auto-refresh: ON (5 min)";
    // Compare-table state
    let compareData = [];     // [{ city, data | null }]
    let filter = "all";       // all | rain | diff
    let sortByTemp = false;

    const WET = ["Rainy", "Stormy"];

    const cityList = () =>
        [...$("city").options].map((o) => o.value);

    function flash(button, text) {
        const original = button.textContent;
        button.textContent = text;
        setTimeout(() => (button.textContent = original), 1500);
    }

    /* ---------- °C / °F ---------- */

    const fmtTemp = (celsius) =>
        unit === "F"
            ? `${Math.round(celsius * 9 / 5 + 32)}°F`
            : `${Math.round(celsius)}°C`;

    function convertText(el) {
        el.textContent = el.textContent.replace(
            /(-?\d+)°C?/g,
            (m, n) => `${Math.round(n * 9 / 5 + 32)}°F`
        );
    }

    function applyUnit() {
        if (unit !== "F") return;
        ["temp", "feels"].forEach((id) => convertText($(id)));
        document
            .querySelectorAll("#days strong, #hours b")
            .forEach(convertText);
    }

    document.addEventListener("weather:loaded", (event) => {
        last = event.detail;
        applyUnit();
    });

    $("unitBtn").addEventListener("click", () => {
        unit = unit === "C" ? "F" : "C";
        $("unitBtn").textContent =
            unit === "C" ? "🌡 Switch to °F" : "🌡 Switch to °C";

        if (last) {
            displayCurrentWeather(last);
            displayFiveDayForecast(last);
            displayHourlyForecast(last);
            applyUnit();
        }

        renderCompare();
    });

    /* ---------- City navigation ---------- */

    function selectCity(index) {
        $("city").selectedIndex = index;
        $("city").dispatchEvent(new Event("change"));
    }

    function moveCity(step) {
        const n = cityList().length;
        selectCity((($("city").selectedIndex + step) % n + n) % n);
    }

    $("prevCity").addEventListener("click", () => moveCity(-1));
    $("nextCity").addEventListener("click", () => moveCity(1));

    $("randomCity").addEventListener("click", () => {
        const n = cityList().length;
        let pick;
        do {
            pick = Math.floor(Math.random() * n);
        } while (n > 1 && pick === $("city").selectedIndex);
        selectCity(pick);
    });

    /* ---------- Auto-refresh (every 5 minutes) ---------- */

    $("autoBtn").addEventListener("click", () => {
        if (autoTimer) {
            clearInterval(autoTimer);
            autoTimer = null;
            $("autoBtn").textContent = "⏱ Auto-refresh: OFF";
        } else {
            autoTimer = setInterval(() => $("refresh").click(), 300000);
            $("autoBtn").textContent = "⏱ Auto-refresh: ON (5 min)";
        }
    });

    /* ---------- Compare all cities ---------- */

    function renderCompare() {
        const body = $("compareBody");
        body.replaceChildren();

        let rows = compareData.map((item, index) => ({ ...item, index }));

        if (filter === "rain") {
            rows = rows.filter(({ data }) =>
                data && (WET.includes(data.prediction) ||
                         WET.includes(data.api_condition)));
        } else if (filter === "diff") {
            rows = rows.filter(({ data }) =>
                data && data.comparison && !data.comparison.match);
        }

        if (sortByTemp) {
            rows.sort((a, b) =>
                (b.data?.current.temperature_2m ?? -999) -
                (a.data?.current.temperature_2m ?? -999));
        }

        if (compareData.length && rows.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 6;
            td.textContent = "No cities match this filter.";
            tr.appendChild(td);
            body.appendChild(tr);
            return;
        }

        rows.forEach(({ city, data, index }) => {
            const tr = document.createElement("tr");
            let cells;

            if (data) {
                const match = data.comparison?.match;
                cells = [
                    city,
                    fmtTemp(data.current.temperature_2m),
                    `${data.current.relative_humidity_2m}%`,
                    data.prediction
                        ? `${icon(data.prediction)} ${data.prediction}` : "—",
                    data.api_condition
                        ? `${icon(data.api_condition)} ${data.api_condition}`
                        : "—",
                    match === undefined ? "—" : match ? "✓" : "✗"
                ];
            } else {
                cells = [city, "Unavailable", "", "", "", ""];
            }

            cells.forEach((text) => {
                const td = document.createElement("td");
                td.textContent = text;
                tr.appendChild(td);
            });

            tr.addEventListener("click", () => {
                selectCity(index);
                window.scrollTo({ top: 0, behavior: "smooth" });
            });

            body.appendChild(tr);
        });
    }

    $("compareBtn").addEventListener("click", async () => {
        const button = $("compareBtn");
        const cities = cityList();

        $("compareBox").hidden = false;
        $("compareNote").textContent = `Loading ${cities.length} cities...`;
        $("compareBody").replaceChildren();
        button.disabled = true;

        // log=0 keeps the comparison out of the prediction history
        const results = await Promise.allSettled(
            cities.map((city) =>
                fetch(`/api/weather?city=${encodeURIComponent(city)}&log=0`)
                    .then((r) =>
                        r.ok ? r.json() : Promise.reject(new Error(r.status)))
            )
        );

        compareData = cities.map((city, i) => ({
            city,
            data: results[i].status === "fulfilled"
                ? results[i].value : null
        }));

        renderCompare();

        const failed = compareData.filter((c) => !c.data).length;
        $("compareNote").textContent =
            "Click any row to open that city." +
            (failed ? ` (${failed} city failed to load.)` : "");
        button.disabled = false;
    });

    function setFilter(name) {
        filter = name;
        renderCompare();
    }

    $("fAll").addEventListener("click", () => setFilter("all"));
    $("fRain").addEventListener("click", () => setFilter("rain"));
    $("fDiff").addEventListener("click", () => setFilter("diff"));
    $("fSort").addEventListener("click", () => {
        sortByTemp = !sortByTemp;
        $("fSort").textContent = sortByTemp
            ? "↕ Sorted by temperature (on)" : "↕ Sort by temperature";
        renderCompare();
    });

    $("closeCompare").addEventListener("click", () => {
        $("compareBox").hidden = true;
    });

    /* ---------- Copy summary ---------- */

    function summaryText() {
        return (
            `${$("cityName").textContent}: ${$("temp").textContent}, ` +
            `${$("condition").textContent}. ` +
            `Humidity ${$("humidity").textContent}%, ` +
            `wind ${$("wind").textContent} km/h, ` +
            `pressure ${$("pressure").textContent} hPa, ` +
            `cloud cover ${$("cloud").textContent}%. ` +
            `${$("ml").textContent}.`
        );
    }

    $("copyBtn").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(summaryText());
            flash($("copyBtn"), "✓ Copied!");
        } catch {
            flash($("copyBtn"), "Copy failed");
        }
    });

    /* ---------- Download hourly forecast as CSV ---------- */

    $("csvBtn").addEventListener("click", () => {
        if (!last) {
            flash($("csvBtn"), "No data yet");
            return;
        }

        const h = last.hourly;
        const lines = ["time,temperature_c,wind_kmh,condition"];

        h.time.forEach((time, i) => {
            lines.push([
                time,
                h.temperature_2m[i],
                h.wind_speed_10m[i],
                weatherCode(h.weather_code[i])
            ].join(","));
        });

        const url = URL.createObjectURL(
            new Blob([lines.join("\n")], { type: "text/csv" })
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `${last.city}_hourly.csv`;
        link.click();
        URL.revokeObjectURL(url);
    });

    /* ---------- Show / hide ML panels ---------- */

    $("mlBtn").addEventListener("click", () => {
        const section = document.querySelector(".ml-section");
        const hidden = section.style.display === "none";
        section.style.display = hidden ? "" : "none";
        $("mlBtn").textContent =
            hidden ? "🧠 Hide ML panels" : "🧠 Show ML panels";
    });

    /* ---------- Fullscreen / Print ---------- */

    $("fullBtn").addEventListener("click", () => {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen();
        } else {
            flash($("fullBtn"), "Not supported");
        }
    });

    $("printBtn").addEventListener("click", () => window.print());
})();
