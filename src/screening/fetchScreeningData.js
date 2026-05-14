/**
 * fetchScreeningData.js
 *
 * Zweck:
 * - lädt die externen Rohdaten für Import_Raw_Screening
 * - bereitet den technischen Screening-Export in JSON und CSV vor
 * - nutzt dafür die aktuell konfigurierte Fundamentals- und Marktdatenquelle
 */

import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { createScreeningId } from "./utils/screeningUtils.js";
import { fetchEarnings } from "../trades/fetchEarnings.js";

/**
 * Test-/Startuniversum für I14.
 * Später wird diese Liste durch einen echten Screening-Input ersetzt.
 */
const SCREENING_TICKERS = config.earnings.symbols;

/**
 * Liest den aktuell verwendeten FMP API Key.
 * Für I14 nutzen wir FMP als Fundamentals-Quelle für
 * Company, Market Cap und Revenue Growth YoY.
 */
const FMP_API_KEY = process.env.FMP_API_KEY;

if (!FMP_API_KEY) {
    console.error("Fehler: FMP_API_KEY fehlt in den Umgebungsvariablen.");
    process.exit(1);
}

/**
 * Baut eine FMP-URL aus Endpoint und Query-Parametern.
 */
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

/**
 * Holt JSON von einer URL und bricht bei HTTP-Fehlern sauber ab.
 */
async function fetchJson(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} für ${url}`);
    }

    return response.json();
}

/**
 * Prüft, ob ein Preis die definierte Mindestschwelle erfüllt.
 * Für den aktuellen Stand nutzen wir 2 USD als einfache V1-Grenze.
 * Wert kommt aus config.
 */
function calculatePriceFloorPass(price) {
    const minimumPrice = config.screening.minimumPrice;

    if (typeof price !== "number") {
        return null;
    }

    return price >= minimumPrice;
}

function calculateLiquidityPass(avgDailyDollarVolume) {
    const minimumAvgDailyDollarVolume =
        config.screening.minimumAvgDailyDollarVolume;

    if (typeof avgDailyDollarVolume !== "number") {
        return null;
    }

    return avgDailyDollarVolume >= minimumAvgDailyDollarVolume;
}

function calculateMarketCapPass(marketCap) {
    const minimumMarketCap = config.screening.minimumMarketCap;
    const maximumMarketCap = config.screening.maximumMarketCap;

    if (typeof marketCap !== "number") {
        return null;
    }

    return marketCap >= minimumMarketCap && marketCap <= maximumMarketCap;
}

function calculateUniversePass(marketCapPass) {
    if (marketCapPass === null) {
        return null;
    }

    return marketCapPass === true;
}

function calculateCoverageQualityFlag({
    company,
    marketCap,
    price,
    revenueGrowthYoY,
    earningsDate,
}) {
    if (
        company &&
        marketCap !== null &&
        price !== null &&
        revenueGrowthYoY !== null &&
        earningsDate
    ) {
        return "OK";
    }

    return "CHECK";
}

function escapeCsvValue(value) {
    if (value === null || value === undefined) {
        return "";
    }

    const stringValue = String(value);

    if (
        stringValue.includes(",") ||
        stringValue.includes('"') ||
        stringValue.includes("\n")
    ) {
        return `"${stringValue.replaceAll('"', '""')}"`;
    }

    return stringValue;
}

function buildScreeningCsv(rows) {
    const headers = [
        "screeningId",
        "ticker",
        "company",
        "earningsDate",
        "marketCap",
        "price",
        "averageVolume",
        "revenueGrowthYoY",
        "avgDailyDollarVolume",
        "priceFloorPass",
        "liquidityPass",
        "universePass",
        "filterReason",
        "dataSource",
        "fetchedAt",
        "coverageQualityFlag",
    ];

    const csvHeader = headers.join(",");

    const csvRows = rows.map((row) =>
        headers.map((header) => escapeCsvValue(row[header])).join(","),
    );

    return [csvHeader, ...csvRows].join("\n");
}

function calculateFilterReason({ priceFloorPass, liquidityPass, marketCap }) {
    const reasons = [];

    if (priceFloorPass === false) {
        reasons.push("price_below_floor");
    }

    if (liquidityPass === false) {
        reasons.push("liquidity_below_min");
    }

    if (typeof marketCap !== "number") {
        reasons.push("missing_market_cap");
    } else {
        if (marketCap < config.screening.minimumMarketCap) {
            reasons.push("market_cap_below_min");
        }

        if (marketCap > config.screening.maximumMarketCap) {
            reasons.push("market_cap_above_max");
        }
    }

    return reasons.length > 0 ? reasons.join(",") : null;
}

/**
 * Lädt die externen Screening-Rohfelder für einen Ticker.
 * Für I14 holen wir hier nur:
 * - Company
 * - Market Cap
 * - Revenue Growth YoY
 * - zusätzlich Price als Rohwert
 */
async function fetchScreeningRawFields(ticker, fetchedAt, earningsDate) {
    const profileUrl = buildUrl("/stable/profile", { symbol: ticker });
    const growthUrl = buildUrl("/stable/income-statement-growth", {
        symbol: ticker,
        period: "quarter",
    });

    const profileData = await fetchJson(profileUrl);
    const growthData = await fetchJson(growthUrl);

    const profile = Array.isArray(profileData)
        ? profileData[0] ?? null
        : profileData;
    const growth = Array.isArray(growthData)
        ? growthData[0] ?? null
        : growthData;

    const price = profile?.price ?? null;
    const averageVolume = profile?.averageVolume ?? null;
    const marketCap = profile?.marketCap ?? null;
    const revenueGrowthYoY = growth?.growthRevenue ?? null;

    const avgDailyDollarVolume =
        typeof price === "number" && typeof averageVolume === "number"
            ? price * averageVolume
            : null;

    const priceFloorPass = calculatePriceFloorPass(price);
    const liquidityPass = calculateLiquidityPass(avgDailyDollarVolume);
    const marketCapPass = calculateMarketCapPass(marketCap);
    const universePass = calculateUniversePass(marketCapPass);

    const filterReason = calculateFilterReason({
        priceFloorPass,
        liquidityPass,
        marketCap,
    });

    return {
        screeningId: createScreeningId(ticker, earningsDate, fetchedAt),
        ticker,
        company: profile?.companyName ?? null,
        earningsDate,
        marketCap,
        price,
        averageVolume,
        revenueGrowthYoY,
        avgDailyDollarVolume,
        priceFloorPass,
        liquidityPass,
        universePass,
        filterReason,
        dataSource: "FMP",
        fetchedAt,
        coverageQualityFlag: calculateCoverageQualityFlag({
            company: profile?.companyName ?? null,
            marketCap,
            price,
            revenueGrowthYoY,
            earningsDate,
        }),
    };
}

/**
 * Lädt die Rohfelder für alle Testticker.
 */
async function fetchAllScreeningRawFields() {
    const results = [];

    const fetchedAt = new Date().toISOString();

    const earningsRows = await fetchEarnings({
        from: config.earnings.from,
        to: config.earnings.to,
        symbols: SCREENING_TICKERS,
    });

    const earningsByTicker = new Map(
        earningsRows.map((row) => [
            String(row.symbol || "").toUpperCase(),
            row.date ?? null,
        ]),
    );

    for (const ticker of SCREENING_TICKERS) {
        try {
            console.log(`Lade Screening-Rohdaten für ${ticker} ...`);

            const earningsDate = earningsByTicker.get(ticker) ?? null;

            const row = await fetchScreeningRawFields(
                ticker,
                fetchedAt,
                earningsDate,
            );
            results.push(row);
        } catch (error) {
            results.push({
                ticker,
                error: error.message,
            });
        }
    }

    return results;
}

/**
 * Speichert JSON-Dateien.
 */
async function saveJson(filePath, payload) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");
}

async function saveCsv(filePath, csvContent) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, csvContent, "utf-8");
}

/**
 * Hauptlauf für I14:
 * - lädt Rohfelder für die Testticker
 * - speichert das Ergebnis als erste technische Screening-Rohdatei
 */
async function main() {
    try {
        const data = await fetchAllScreeningRawFields();

        const payload = {
            meta: {
                createdAt: new Date().toISOString(),
                source: "fetchScreeningData.js",
                rowCount: data.length,
                tickers: SCREENING_TICKERS,
            },
            data,
        };

        const outputDir = path.resolve(process.cwd(), "output");

        const jsonOutputPath = path.join(
            outputDir,
            "import_raw_screening.json",
        );

        const csvOutputPath = path.join(outputDir, "import_raw_screening.csv");

        await saveJson(jsonOutputPath, payload);

        const csvContent = buildScreeningCsv(data);
        await saveCsv(csvOutputPath, csvContent);

        console.log(`Saved screening test JSON: ${jsonOutputPath}`);
        console.log(`Saved screening test CSV: ${csvOutputPath}`);
        console.log(JSON.stringify(data, null, 2));
    } catch (error) {
        console.error("fetchScreeningData failed:");
        console.error(error);
        process.exit(1);
    }
}

main();
