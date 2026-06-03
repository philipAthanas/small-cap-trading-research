/**
 * buildUniverse.js
 *
 * Zweck:
 * - baut eine generische Small-Cap-Kandidatenquelle über den FMP Company Screener
 * - nutzt config.universe als technische Quelle
 * - nutzt config.screening als fachliche Filterdefinition
 * - schreibt output/universe_candidates.json
 *
 * Wichtig:
 * Diese Datei ersetzt die alte hart codierte Tickerliste.
 * Sie erzeugt noch keinen Score und keine Earnings-Date-Logik.
 */

import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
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
        const body = await response.text();
        throw new Error(`HTTP ${response.status} für ${url} - ${body}`);
    }

    return response.json();
}

function toNumberOrNull(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }

    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
}

function normalizeTicker(value) {
    if (value === null || value === undefined) {
        return null;
    }

    const ticker = String(value).trim().toUpperCase();

    return ticker.length > 0 ? ticker : null;
}

function getTicker(row) {
    return normalizeTicker(row.symbol ?? row.ticker);
}

function getCompany(row) {
    return row.companyName ?? row.company ?? row.name ?? null;
}

function getExchange(row) {
    return row.exchangeShortName ?? row.exchange ?? row.exchangeName ?? null;
}

function getAverageVolume(row) {
    return toNumberOrNull(
        row.averageVolume ?? row.avgVolume ?? row.volumeAvg ?? row.volume,
    );
}

function isExcludedSector(row) {
    const sector = String(row.sector ?? "").toLowerCase();
    return sector === "financial services";
}

function mapUniverseRow(row) {
    const ticker = getTicker(row);
    const price = toNumberOrNull(row.price);
    const marketCap = toNumberOrNull(row.marketCap);
    const averageVolume = getAverageVolume(row);

    const avgDailyDollarVolume =
        typeof price === "number" && typeof averageVolume === "number"
            ? price * averageVolume
            : null;

    return {
        ticker,
        company: getCompany(row),
        sector: row.sector ?? null,
        industry: row.industry ?? null,
        exchange: getExchange(row),
        country: row.country ?? null,
        marketCap,
        price,
        averageVolume,
        avgDailyDollarVolume,
        isActivelyTrading: row.isActivelyTrading ?? null,
        source: "FMP_COMPANY_SCREENER",
    };
}

function isAllowedExchange(row) {
    const exchange = String(row.exchange ?? "").toUpperCase();

    const allowedExchanges = ["NASDAQ", "NYSE", "AMEX"];

    return allowedExchanges.includes(exchange);
}

/**
 * Harte fachliche Mindestprüfung.
 *
 * Hinweis:
 * Wenn averageVolume im Screener-Response fehlt, wird die Liquidität
 * später in buildScreening.js erneut geprüft. Hier wird dann nicht
 * vorschnell ausgeschlossen, sondern nur gekennzeichnet.
 */
function applyLocalUniverseFilters(row) {
    const sectorExcluded = isExcludedSector(row);
    const minimumPrice = config.screening.minimumPrice;
    const exchangeAllowed = isAllowedExchange(row);
    const minimumMarketCap = config.screening.minimumMarketCap;
    const maximumMarketCap = config.screening.maximumMarketCap;
    const minimumAvgDailyDollarVolume =
        config.screening.minimumAvgDailyDollarVolume;

    const pricePass =
        typeof row.price === "number" ? row.price >= minimumPrice : false;

    const marketCapPass =
        typeof row.marketCap === "number"
            ? row.marketCap >= minimumMarketCap &&
              row.marketCap <= maximumMarketCap
            : false;

    const liquidityPreCheck =
        typeof row.avgDailyDollarVolume === "number"
            ? row.avgDailyDollarVolume >= minimumAvgDailyDollarVolume
            : null;

    const securityTypeExcluded = isExcludedSecurityType(row);

    function isExcludedSecurityType(row) {
        const text = [
            row.ticker,
            row.symbol,
            row.company,
            row.companyName,
            row.name,
            row.sector,
            row.industry,
            row.exchange,
            row.exchangeShortName,
            row.exchangeName,
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        const excludedTerms = [
            "etf",
            "fund",
            "trust",
            "reit",
            "income",
            "treasury",
            "bond",
            "municipal",
            "index",
            "spdr",
            "ishares",
            "invesco",
            "vanguard",
            "proshares",
            "microsectors",
            "bondbloxx",
            "nuveen",
            "leveraged",
            "inverse",
            "etn",
            "portfolio",
            "institutional class",
            "government",
            "fixed income",
            "retirement",
        ];

        return excludedTerms.some((term) => text.includes(term));
    }

    const universePass =
        row.ticker !== null &&
        pricePass === true &&
        marketCapPass === true &&
        securityTypeExcluded === false &&
        sectorExcluded === false &&
        exchangeAllowed === true;

    const filterReasons = [];

    if (securityTypeExcluded) {
        filterReasons.push("EXCLUDED_SECURITY_TYPE");
    }

    if (!row.ticker) {
        filterReasons.push("MISSING_TICKER");
    }

    if (!pricePass) {
        filterReasons.push("PRICE_BELOW_MINIMUM");
    }

    if (!marketCapPass) {
        filterReasons.push("MARKET_CAP_OUT_OF_RANGE");
    }

    if (liquidityPreCheck === false) {
        filterReasons.push("LIQUIDITY_BELOW_MINIMUM_IN_SCREENER");
    }

    if (liquidityPreCheck === null) {
        filterReasons.push("LIQUIDITY_NOT_AVAILABLE_IN_SCREENER");
    }

    if (sectorExcluded) {
        filterReasons.push("EXCLUDED_SECTOR");
    }

    if (!exchangeAllowed) {
        filterReasons.push("EXCLUDED_EXCHANGE");
    }

    return {
        ...row,
        universePricePass: pricePass,
        universeMarketCapPass: marketCapPass,
        universeLiquidityPreCheck: liquidityPreCheck,
        universeSecurityTypeExcluded: securityTypeExcluded,
        universeCandidatePass: universePass,
        universeExchangeAllowed: exchangeAllowed,
        universeFilterReason:
            filterReasons.length > 0 ? filterReasons.join(";") : null,
    };
}

function deduplicateByTicker(rows) {
    const seen = new Set();
    const result = [];

    for (const row of rows) {
        if (!row.ticker) {
            continue;
        }

        if (seen.has(row.ticker)) {
            continue;
        }

        seen.add(row.ticker);
        result.push(row);
    }

    return result;
}

async function saveJson(filePath, payload) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");
}

async function fetchUniverseBand(band) {
    const limit = band.limit ?? config.universe.limit ?? 100;

    const screenerParams = {
        marketCapMoreThan: band.marketCapMin,
        marketCapLowerThan: band.marketCapMax,
        priceMoreThan: config.screening.minimumPrice,
        country: config.universe.country ?? "US",
        isActivelyTrading: config.universe.isActivelyTrading ?? true,
        limit,
    };

    const url = buildUrl("/stable/company-screener", screenerParams);

    console.log(
        `Lade Universe-Band ${band.name}: ${band.marketCapMin} - ${band.marketCapMax}, Limit: ${limit}`,
    );

    const response = await fetchJson(url);

    if (!Array.isArray(response)) {
        throw new Error(
            `FMP Company Screener response must be an array for band ${band.name}.`,
        );
    }

    const mappedRows = response.map((row) => ({
        ...mapUniverseRow(row),
        universeBand: band.name,
    }));

    const filteredRows = mappedRows.map(applyLocalUniverseFilters);
    const passedRows = filteredRows.filter(
        (row) => row.universeCandidatePass === true,
    );

    return {
        bandName: band.name,
        screenerParams,
        rawRows: response.length,
        filteredRows,
        passedRows,
    };
}

async function buildUniverse() {
    const bands = Array.isArray(config.universe.marketCapBands)
        ? config.universe.marketCapBands
        : [];

    if (bands.length === 0) {
        throw new Error(
            "config.universe.marketCapBands must contain at least one band.",
        );
    }

    console.log("Lade Universe-Kandidaten über FMP Company Screener ...");
    console.log(`Market-Cap-Bänder: ${bands.length}`);

    const bandResults = [];

    for (const band of bands) {
        const result = await fetchUniverseBand(band);
        bandResults.push(result);
    }

    const allFilteredRows = bandResults.flatMap(
        (result) => result.filteredRows,
    );
    const allPassedRows = bandResults.flatMap((result) => result.passedRows);
    const uniqueRows = deduplicateByTicker(allPassedRows);

    const duplicateCount = allPassedRows.length - uniqueRows.length;

    return {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildUniverse.js",
            provider: "FMP",
            endpoint: "/stable/company-screener",
            researchPeriod: config.research.researchPeriod,
            periodStart: config.research.periodStart,
            periodEnd: config.research.periodEnd,
            filters: {
                marketCapBands: bands,
                localScreening: {
                    minimumPrice: config.screening.minimumPrice,
                    minimumAvgDailyDollarVolume:
                        config.screening.minimumAvgDailyDollarVolume,
                    minimumMarketCap: config.screening.minimumMarketCap,
                    maximumMarketCap: config.screening.maximumMarketCap,
                },
            },
            rowCountRaw: bandResults.reduce(
                (sum, result) => sum + result.rawRows,
                0,
            ),
            rowCountAfterLocalFilters: allPassedRows.length,
            rowCountOutput: uniqueRows.length,
            duplicateCount,
            notes: "Universe is generated by FMP Company Screener using configured market-cap bands and locally checked against project screening thresholds.",
        },
        data: uniqueRows,
        diagnostics: {
            bands: bandResults.map((result) => ({
                bandName: result.bandName,
                screenerParams: result.screenerParams,
                rawRows: result.rawRows,
                passedRows: result.passedRows.length,
                rejectedRows:
                    result.filteredRows.length - result.passedRows.length,
            })),
            duplicateCount,
            rejectedRows: allFilteredRows
                .filter((row) => row.universeCandidatePass !== true)
                .map((row) => ({
                    ticker: row.ticker,
                    company: row.company,
                    universeBand: row.universeBand,
                    marketCap: row.marketCap,
                    price: row.price,
                    averageVolume: row.averageVolume,
                    avgDailyDollarVolume: row.avgDailyDollarVolume,
                    universeFilterReason: row.universeFilterReason,
                })),
        },
    };
}

async function main() {
    try {
        const outputPath = path.resolve(config.universe.outputPath);
        const payload = await buildUniverse();

        await saveJson(outputPath, payload);

        console.log(`Universe erzeugt: ${outputPath}`);
        console.log(`Raw Rows: ${payload.meta.rowCountRaw}`);
        console.log(
            `After Local Filters: ${payload.meta.rowCountAfterLocalFilters}`,
        );
        console.log(`Output Rows: ${payload.meta.rowCountOutput}`);
    } catch (error) {
        console.error("buildUniverse failed:");
        console.error(error);
        process.exit(1);
    }
}

main();
