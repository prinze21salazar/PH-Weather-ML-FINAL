/* ==========================================
   INSIGHTS: rain alert, favorites, what-if,
   prediction history. Loaded after app.js.
   ========================================== */

(() => {
    const $ = (id) => document.getElementById(id);
    const WET = ["Rainy", "Stormy"];

    let last = null;

    /* ---------- helpers ---------- */

    function readStore(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeStore(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch { /* storage blocked: feature just won't persist */ }
    }

    async function api(url, options) {
        const response = await fetch(url, options);
        let data = null;
        try { data = await response.json(); } catch { /* not JSON */ }
        if (!response.ok) {
            throw new Error(
                (data && data.error) || `Request failed (${response.status})`
            );
        }
        return data;
    }

    const cityList = () => [...$("city").options].map((o) => o.value);

    function setCity(city) {
        $("city").value = city;
        $("city").dispatchEvent(new Event("change"));
    }

    function renderBars(container, probabilities, selected) {
        container.replaceChildren();

        Object.entries(probabilities)
            .sort((a, b) => b[1] - a[1])
            .forEach(([label, value]) => {
                const pct = Math.max(0, Math.min(100, Number(value)));

                const row = document.createElement("div");
                row.className = "ml-bar-row";

                const heading = document.createElement("div");
                heading.className = "ml-bar-heading";
                const name = document.createElement("span");
                name.textContent = `${icon(label)} ${label}`;
                const score = document.createElement("strong");
                score.textContent = `${pct.toFixed(1)}%`;
                heading.append(name, score);

                const track = document.createElement("div");
                track.className = "ml-bar-track";
                const fill = document.createElement("div");
                fill.className = "ml-bar-fill";
                if (label === selected) fill.classList.add("ml-bar-selected");
                fill.style.width = `${pct}%`;
                track.appendChild(fill);

                row.append(heading, track);
                container.appendChild(row);
            });
    }

    /* ---------- rain alert + last-updated note ---------- */

    function showAlert(d) {
        const box = $("rainAlert");
        const mlWet = WET.includes(d.prediction);
        const apiWet = WET.includes(d.api_condition);

        if (!mlWet && !apiWet) {
            box.hidden = true;
            return;
        }

        const parts = [];
        if (mlWet) parts.push(`ML predicts ${d.prediction} (${d.confidence}%)`);
        if (apiWet) parts.push(`Open-Meteo reports ${d.api_condition}`);

        const stormy =
            d.prediction === "Stormy" || d.api_condition === "Stormy";

        box.textContent =
            `${stormy ? "⛈" : "🌧"} Wet weather in ${d.city}: ` +
            `${parts.join(" · ")}. Demo estimate, not an official PAGASA warning.`;
        box.hidden = false;
    }

   function showUpdated(d) {
    if (!d.fetched_at) {
        $("updated").textContent =
            "Weather update time unavailable.";
        return;
    }

    const fetchedTime = new Date(
        d.fetched_at * 1000
    ).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
        day: "numeric"
    });

    const weatherTime =
        d.current?.time?.replace("T", " ") ||
        "Unavailable";

    $("updated").textContent =
        `Weather data: ${weatherTime} (PH Time) | ` +
        `Retrieved: ${fetchedTime}` +
        (d.stale ? " | WARNING: Outdated data" : "");
}

    /* ---------- favorites ---------- */

    let favorites = readStore("phw_favorites", []);

    function renderFavorites() {
        const valid = cityList();
        favorites = favorites.filter((c) => valid.includes(c));

        const box = $("favorites");
        box.replaceChildren();

        favorites.forEach((city) => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "chip";
            chip.textContent = `★ ${city}`;
            chip.addEventListener("click", () => setCity(city));
            box.appendChild(chip);
        });

        box.hidden = favorites.length === 0;

        $("favBtn").textContent = favorites.includes($("city").value)
            ? "★ Favorited" : "☆ Favorite this city";
    }

    $("favBtn").addEventListener("click", () => {
        const city = $("city").value;
        favorites = favorites.includes(city)
            ? favorites.filter((c) => c !== city)
            : [...favorites, city];
        writeStore("phw_favorites", favorites);
        renderFavorites();
    });

    $("city").addEventListener("change", renderFavorites);

    /* ---------- prediction history ---------- */

    let historyItems = [];

    function formatTime(iso) {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return iso;
        return date.toLocaleString("en-PH", {
            timeZone: "Asia/Manila",
            month: "short", day: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    }

    async function loadHistory() {
        try {
            const data = await api("/api/history");
            historyItems = data.items;

            const body = $("historyBody");
            body.replaceChildren();

            data.items.forEach((item) => {
                const tr = document.createElement("tr");
                [
                    formatTime(item.ts),
                    item.city,
                    item.prediction ? `${icon(item.prediction)} ${item.prediction}` : "—",
                    item.confidence != null ? `${item.confidence}%` : "—",
                    item.api_condition ? `${icon(item.api_condition)} ${item.api_condition}` : "—",
                    item.match ? "✓" : "✗"
                ].forEach((text) => {
                    const td = document.createElement("td");
                    td.textContent = text;
                    tr.appendChild(td);
                });
                body.appendChild(tr);
            });

            $("historyNote").textContent = data.total
                ? `${data.total} predictions saved. ML agrees with Open-Meteo ` +
                  `${data.agreement}% of the time (agreement is not accuracy). ` +
                  `Showing the latest ${data.items.length}.`
                : "No predictions saved yet. Load a city to start the log.";
        } catch (error) {
            $("historyNote").textContent =
                `History unavailable: ${error.message}`;
        }
    }

    $("histRefresh").addEventListener("click", loadHistory);

    $("histClear").addEventListener("click", async () => {
        if (!confirm("Delete all saved predictions?")) return;
        try {
            await api("/api/history/clear", { method: "POST" });
            await loadHistory();
        } catch (error) {
            $("historyNote").textContent = error.message;
        }
    });

    $("histCsv").addEventListener("click", () => {
        if (!historyItems.length) {
            $("historyNote").textContent = "Nothing to export yet.";
            return;
        }

        const lines = ["time_utc,city,ml_prediction,score_percent,open_meteo,match"];
        historyItems.forEach((i) => lines.push(
            [i.ts, i.city, i.prediction, i.confidence, i.api_condition,
             i.match ? "yes" : "no"].join(",")
        ));

        const url = URL.createObjectURL(
            new Blob([lines.join("\n")], { type: "text/csv" })
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "prediction_history.csv";
        link.click();
        URL.revokeObjectURL(url);
    });

    /* ---------- what-if predictor ---------- */

    const inputs = [...document.querySelectorAll("[data-feature]")];
    let predictTimer = null;
    let predictRun = 0;

    const PRESETS = {
        sunny:  { temperature_2m: 33, relative_humidity_2m: 55, pressure_msl: 1011, wind_speed_10m: 10, wind_direction_10m: 90,  cloud_cover: 5 },
        rainy:  { temperature_2m: 26, relative_humidity_2m: 92, pressure_msl: 1006, wind_speed_10m: 18, wind_direction_10m: 200, cloud_cover: 95 },
        partly: { temperature_2m: 24, relative_humidity_2m: 86, pressure_msl: 1012, wind_speed_10m: 6,  wind_direction_10m: 160, cloud_cover: 63 },
        cloudy: { temperature_2m: 29, relative_humidity_2m: 56, pressure_msl: 1011, wind_speed_10m: 19, wind_direction_10m: 152, cloud_cover: 94 }
    };

    function setValues(values) {
        inputs.forEach((input) => {
            const raw = values[input.dataset.feature];
            if (raw === undefined || raw === null || Number.isNaN(Number(raw))) {
                return;
            }
            const clamped = Math.min(
                Number(input.max), Math.max(Number(input.min), Number(raw))
            );
            input.value = clamped;
            input.nextElementSibling.textContent = clamped;
        });
    }

    async function predict() {
        const run = ++predictRun;
        const button = $("wiPredict");
        const values = {};
        inputs.forEach((i) => (values[i.dataset.feature] = Number(i.value)));

        button.disabled = true;

        try {
            const data = await api("/api/predict", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values)
            });

            if (run !== predictRun) return;   // newer request exists

            $("wiHeadline").textContent =
                `${icon(data.prediction)} ${data.prediction} · ${data.confidence}% model score`;
            renderBars($("wiBars"), data.class_probabilities, data.prediction);
            $("wiError").textContent = "";
        } catch (error) {
            if (run !== predictRun) return;
            $("wiError").textContent = error.message;
        } finally {
            if (run === predictRun) button.disabled = false;
        }
    }

    function schedulePredict() {
        clearTimeout(predictTimer);
        predictTimer = setTimeout(predict, 350);
    }

    inputs.forEach((input) => {
        input.addEventListener("input", () => {
            input.nextElementSibling.textContent = input.value;
            schedulePredict();
        });
    });

    $("wiPredict").addEventListener("click", predict);

    document.querySelectorAll("[data-preset]").forEach((button) => {
        button.addEventListener("click", () => {
            setValues(PRESETS[button.dataset.preset]);
            predict();
        });
    });

    $("wiCurrent").addEventListener("click", () => {
        if (!last) {
            $("wiError").textContent = "Load a city first.";
            return;
        }
        setValues(last.current);
        predict();
    });

    $("wiReset").addEventListener("click", () => {
        const defaults = {};
        inputs.forEach((i) => (defaults[i.dataset.feature] = i.dataset.default));
        setValues(defaults);
        predict();
    });

    /* ---------- react to new weather data ---------- */

    document.addEventListener("weather:loaded", (event) => {
        last = event.detail;
        showAlert(last);
        showUpdated(last);
        renderFavorites();
        loadHistory();
    });

    renderFavorites();
})();
