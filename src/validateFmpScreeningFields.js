import "dotenv/config";
import fs from "fs";
import path from "path";

const TICKERS = ["TALK", "EVGO", "ONDS", "BKSY"];
const FMP_API_KEY = process.env.FMP_API_KEY;

if (!FMP_API_KEY) {
    console.error("Fehler: FMP_API_KEY fehlt in den Umgebungsvariablen.");
    process.exit(1);
}

function buildUrl(endpoint, params = {}) {
    const url = new URL(`https://financialmodelingprep.com${endpoint}`);

    Object.entries({
        ...params,
        apikey: FMP_API_KEY,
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
    const growthUrl = buildUrl(`/stable/financial-growth`, { symbol: ticker });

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
        growthRawKeys: growth ? Object.keys(growth) : [],
        growthRawPreview: growth,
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
