/**
 * validateScreeningFundamentals.js
 *
 * Zweck:
 * - validiert für eine kleine Testmenge von Tickern,
 *   ob die aktuell konfigurierte Fundamentals-Quelle
 *   die Screening-KPI Company, Market Cap und Growth-Daten
 *   in brauchbarer Form liefert
 * - dient nur der technischen Prüfung für I12
 * - ist noch kein produktiver Pipeline-Baustein
 */

import "dotenv/config";

const TICKERS = ["TALK", "EVGO", "ONDS", "BKSY"];

const API_KEY = process.env.FMP_API_KEY;
const API_BASE_URL = "https://financialmodelingprep.com";

if (!API_KEY) {
    console.error("Fehler: API_KEY fehlt in den Umgebungsvariablen.");
    process.exit(1);
}

function buildUrl(endpoint, params = {}) {
    const url = new URL(`${API_BASE_URL}${endpoint}`);

    Object.entries({
        ...params,
        apikey: API_KEY,
    }).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, value);
        }
    });

    return url.toString();
}

async function fetchJson(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} für ${url}`);
    }

    return response.json();
}

async function validateTicker(ticker) {
    const profileUrl = buildUrl(`/stable/profile`, { symbol: ticker });
    const growthUrl = buildUrl(`/stable/income-statement-growth`, {
        symbol: ticker,
        period: "quarter",
    });

    console.log(`Prüfe ${ticker} ...`);

    const profileData = await fetchJson(profileUrl);
    const growthData = await fetchJson(growthUrl);

    const profile = Array.isArray(profileData)
        ? profileData[0] ?? null
        : profileData;
    const growth = Array.isArray(growthData)
        ? growthData[0] ?? null
        : growthData;

    return {
        ticker,
        company: profile?.companyName ?? null,
        marketCap: profile?.marketCap ?? null,
        price: profile?.price ?? null,
        revenueGrowthYoY: growth?.growthRevenue ?? null,
        growthPeriod: growth?.period ?? null,
        growthDate: growth?.date ?? null,
    };
}

async function main() {
    console.log("I12 Validierung gestartet");
    console.log("Testticker:", TICKERS.join(", "));

    const results = [];

    for (const ticker of TICKERS) {
        try {
            const result = await validateTicker(ticker);
            results.push(result);
        } catch (error) {
            results.push({
                ticker,
                error: error.message,
            });
        }
    }

    console.log(JSON.stringify(results, null, 2));
}

main().catch((error) => {
    console.error("Unerwarteter Fehler:", error.message);
    process.exit(1);
});
