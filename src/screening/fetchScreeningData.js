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
import { governedFetch } from "../api/requestGovernor.js";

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
    // const response = await fetch(url);
    const response = await governedFetch("fmp", url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} für ${url}`);
    }

    return response.json();
}

async function loadUniverseTickers() {
    const universePath = path.resolve(config.universe.outputPath);
    const raw = await fs.readFile(universePath, "utf-8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
        throw new Error("Universe file must contain a data array.");
    }

    const tickers = parsed.data
        .map((row) => row.ticker)
        .filter(Boolean)
        .map((ticker) => String(ticker).trim().toUpperCase());

    return [...new Set(tickers)];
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
        "sector",
        "industry",
        "screeningDate",
        "researchPeriod",
        "earningsDate",
        "marketCap",
        "price",
        "averageVolume",
        "revenueGrowthYoY",
        "avgDailyDollarVolume",
        "screeningDataSource",
        "earningsDateSource",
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
async function fetchScreeningRawFields(ticker, fetchedAt) {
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
        screeningId: createScreeningId(ticker, null, fetchedAt),
        ticker,
        company: profile?.companyName ?? null,
        sector: profile?.sector ?? null,
        industry: profile?.industry ?? null,
        screeningDate: config.research.periodEnd,
        researchPeriod: config.research.researchPeriod,
        earningsDate: null,
        marketCap,
        price,
        averageVolume,
        revenueGrowthYoY,
        avgDailyDollarVolume,
        screeningDataSource: "FMP",
        earningsDateSource: null,
        fetchedAt,
    };
}

async function fetchAllScreeningRawFields() {
    const results = [];
    const screeningTickers = await loadUniverseTickers();

    const fetchedAt = new Date().toISOString();

    for (const ticker of screeningTickers) {
        try {
            console.log(`Lade Screening-Rohdaten für ${ticker} ...`);

            const normalizedTicker = String(ticker).toUpperCase();

            const row = await fetchScreeningRawFields(
                normalizedTicker,
                fetchedAt,
            );

            results.push(row);
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : String(error);
            results.push({
                screeningId: createScreeningId(ticker, null, fetchedAt),
                ticker,
                company: null,
                sector: null,
                industry: null,
                screeningDate: config.research.screeningDate,
                researchPeriod: config.research.researchPeriod,
                earningsDate: null,
                marketCap: null,
                price: null,
                averageVolume: null,
                revenueGrowthYoY: null,
                avgDailyDollarVolume: null,
                screeningDataSource: "FMP",
                earningsDateSource: null,
                fetchedAt,
                error: errorMessage,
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
                tickers: data.map((row) => row.ticker),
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
