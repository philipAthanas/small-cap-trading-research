/**
 * buildScreening.js
 *
 * Zweck:
 * - liest output/import_raw_screening.json
 * - berechnet die Screening-Statuslogik zentral in Node
 * - schreibt output/screening.json
 */

import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

const INPUT_PATH = path.resolve("output/import_raw_screening.json");
const OUTPUT_PATH = path.resolve("output/screening.json");

async function readJson(filePath) {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) {
        return parsed;
    }

    if (Array.isArray(parsed.data)) {
        return parsed.data;
    }

    throw new Error(
        "Input JSON must be an array or an object with a data array.",
    );
}

async function writeJson(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

function calculatePriceFloorPass(price) {
    if (typeof price !== "number") {
        return null;
    }

    return price >= config.screening.minimumPrice;
}

function calculateLiquidityPass(avgDailyDollarVolume) {
    if (typeof avgDailyDollarVolume !== "number") {
        return null;
    }

    return avgDailyDollarVolume >= config.screening.minimumAvgDailyDollarVolume;
}

function calculateMarketCapPass(marketCap) {
    if (typeof marketCap !== "number") {
        return null;
    }

    return (
        marketCap >= config.screening.minimumMarketCap &&
        marketCap <= config.screening.maximumMarketCap
    );
}

function calculateUniversePass(marketCapPass) {
    if (marketCapPass !== true) {
        return false;
    }

    return true;
}

function calculateCoverageQualityFlag(row) {
    const requiredFields = [
        row.screeningId,
        row.ticker,
        row.company,
        row.screeningDate,
        row.researchPeriod,
        row.marketCap,
        row.price,
        row.avgDailyDollarVolume,
        row.revenueGrowthYoY,
    ];

    const hasMissingRequiredField = requiredFields.some(
        (value) => value === null || value === undefined || value === "",
    );

    return hasMissingRequiredField ? "CHECK" : "OK";
}

function calculateFilterReason({ marketCapPass }) {
    if (marketCapPass === false) {
        return "MARKET_CAP_OUT_OF_RANGE";
    }

    if (marketCapPass === null) {
        return "MISSING_MARKET_CAP";
    }

    return null;
}

function calculateAnalysisReadiness(row) {
    if (!row.universePass) {
        return "NOT_IN_UNIVERSE";
    }

    if (row.coverageQualityFlag !== "OK") {
        return "MANUAL_EARNINGS_CHECK";
    }

    if (!row.priceFloorPass || !row.liquidityPass) {
        return "TRADING_CONSTRAINT";
    }

    return "READY";
}

function buildScreeningRow(row) {
    const avgDailyDollarVolume =
        row.avgDailyDollarVolume ??
        (typeof row.price === "number" && typeof row.averageVolume === "number"
            ? row.price * row.averageVolume
            : null);

    const priceFloorPass = calculatePriceFloorPass(row.price);
    const liquidityPass = calculateLiquidityPass(avgDailyDollarVolume);
    const marketCapPass = calculateMarketCapPass(row.marketCap);
    const universePass = calculateUniversePass(marketCapPass);
    const coverageQualityFlag = calculateCoverageQualityFlag({
        ...row,
        avgDailyDollarVolume,
    });

    const screeningRow = {
        screeningId: row.screeningId,
        ticker: row.ticker,
        company: row.company,
        sector: row.sector ?? null,
        industry: row.industry ?? null,
        screeningDate: row.screeningDate ?? null,
        researchPeriod: row.researchPeriod ?? null,
        earningsDate: row.earningsDate ?? null,
        marketCap: row.marketCap,
        price: row.price,
        averageVolume: row.averageVolume,
        avgDailyDollarVolume,
        revenueGrowthYoY: row.revenueGrowthYoY,

        priceFloorPass,
        liquidityPass,
        marketCapPass,
        universePass,
        filterReason: calculateFilterReason({ marketCapPass }),
        coverageQualityFlag,

        screeningDataSource: row.screeningDataSource ?? null,
        earningsDateSource: row.earningsDateSource ?? null,
        fetchedAt: row.fetchedAt,
    };

    return {
        ...screeningRow,
        analysisReadiness: calculateAnalysisReadiness(screeningRow),
    };
}

async function main() {
    const rawRows = await readJson(INPUT_PATH);
    const screeningRows = rawRows.map(buildScreeningRow);

    const output = {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildScreening.js",
            input: "output/import_raw_screening.json",
            rowCount: screeningRows.length,
        },
        data: screeningRows,
    };

    await writeJson(OUTPUT_PATH, output);

    console.log(`Screening JSON erzeugt: ${OUTPUT_PATH}`);
    console.log(`Anzahl Datensätze: ${screeningRows.length}`);
}

main().catch((error) => {
    console.error("Fehler beim Erzeugen von screening.json:");
    console.error(error);
    process.exit(1);
});
