/**
 * fetchScreeningData.js
 *
 * Zweck:
 * - lädt externe Import-/Rohdaten für Import_Raw_Screening
 * - erzeugt output/import_raw_screening.json und output/import_raw_screening.csv
 * - berechnet keine Screening-Statuslogik
 */

import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { createScreeningId } from "./utils/screeningUtils.js";
import { fetchEarnings } from "../trades/fetchEarnings.js";

const SCREENING_TICKERS = config.earnings.symbols;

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
        "dataSource",
        "fetchedAt",
    ];

    const csvHeader = headers.join(",");

    const csvRows = rows.map((row) =>
        headers.map((header) => escapeCsvValue(row[header])).join(","),
    );

    return [csvHeader, ...csvRows].join("\n");
}

/**
 * Lädt die externen Screening-Rohfelder für einen Ticker.
 *
 * Wichtig:
 * Diese Funktion berechnet nur technische Import-/Rohfelder.
 * Keine Screening-Entscheidungen wie priceFloorPass, liquidityPass,
 * universePass, filterReason oder coverageQualityFlag.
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
        dataSource: "FMP",
        fetchedAt,
    };
}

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

            const normalizedTicker = String(ticker).toUpperCase();
            const earningsDate = earningsByTicker.get(normalizedTicker) ?? null;

            const row = await fetchScreeningRawFields(
                normalizedTicker,
                fetchedAt,
                earningsDate,
            );

            results.push(row);
        } catch (error) {
            results.push({
                screeningId: createScreeningId(ticker, null, fetchedAt),
                ticker,
                company: null,
                earningsDate: null,
                marketCap: null,
                price: null,
                averageVolume: null,
                revenueGrowthYoY: null,
                avgDailyDollarVolume: null,
                dataSource: "FMP",
                fetchedAt,
                error: error.message,
            });
        }
    }

    return results;
}

async function saveJson(filePath, payload) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");
}

async function saveCsv(filePath, csvContent) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, csvContent, "utf-8");
}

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

        console.log(`Saved screening raw JSON: ${jsonOutputPath}`);
        console.log(`Saved screening raw CSV: ${csvOutputPath}`);
        console.log(`Rows: ${data.length}`);
    } catch (error) {
        console.error("fetchScreeningData failed:");
        console.error(error);
        process.exit(1);
    }
}

main();
