/**
 * buildPreEarningsBehavior.js
 *
 * Zweck:
 * - liest output/pre_event_candidate_score.json
 * - berechnet für jeden Kandidaten echte US-Handelstage D-xx
 * - erzeugt output/pre_earnings_behavior.json
 */

import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { governedFetch } from "../../api/requestGovernor.js";

import {
    preEarningsOffsets,
    preEarningsOutputFileName,
    preEarningsOutputMeta,
} from "./preEarningsSchema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, "../../../");

const INPUT_CANDIDATE_SCORE_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "pre_event_candidate_score.json",
);

const INPUT_EARNINGS_RESOLUTION_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "earnings_date_resolution.json",
);

const OUTPUT_PATH = path.join(
    PROJECT_ROOT,
    "output",
    preEarningsOutputFileName,
);

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function toDateOnly(value) {
    if (!value) return null;
    return new Date(value).toISOString().slice(0, 10);
}

function addCalendarDays(dateString, days) {
    const date = new Date(`${dateString}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function getFmpApiKey() {
    return process.env.FMP_API_KEY ?? null;
}

function buildFmpUrl(endpoint, params = {}) {
    const apiKey = getFmpApiKey();

    if (!apiKey) {
        throw new Error(
            "Missing FMP API key. Expected process.env.FMP_API_KEY.",
        );
    }

    const url = new URL(`https://financialmodelingprep.com${endpoint}`);

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
            url.searchParams.set(key, value);
        }
    }

    url.searchParams.set("apikey", apiKey);

    return url.toString();
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, options = {}) {
    const { maxRetries = 3, retryDelayMs = 60_000 } = options;

    for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
        const response = await governedFetch("fmp", url);

        if (response.ok) {
            return response.json();
        }

        const body = await response.text();

        if (response.status === 429 && attempt < maxRetries) {
            console.warn(
                `FMP 429 Rate Limit. Warte ${
                    retryDelayMs / 1000
                }s und versuche erneut (${attempt}/${maxRetries})...`,
            );

            await sleep(retryDelayMs);
            continue;
        }

        throw new Error(
            `FMP request failed: ${response.status} ${response.statusText} - ${body}`,
        );
    }
}

function normalizeFmpRows(rows) {
    return rows
        .filter((row) => row?.date)
        .map((row) => ({
            date: row.date,
            open: typeof row.open === "number" ? row.open : null,
            high: typeof row.high === "number" ? row.high : null,
            low: typeof row.low === "number" ? row.low : null,
            close: typeof row.close === "number" ? row.close : null,
            adjClose: typeof row.adjClose === "number" ? row.adjClose : null,
            volume: typeof row.volume === "number" ? row.volume : null,
        }))
        .filter((row) => row.date && typeof row.close === "number")
        .sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchFmpPriceRows(ticker, earningsDate) {
    // 45 Kalendertage vor Earnings reichen normalerweise für mindestens 20 Handelstage.
    // +5 Kalendertage Nachlauf hilft, falls Earnings auf Wochenende/Feiertag fällt
    // oder FMP den Endpunkt inkl./exkl. unterschiedlich behandelt.
    const from = addCalendarDays(earningsDate, -45);
    const to = addCalendarDays(earningsDate, 5);

    const url = buildFmpUrl("/stable/historical-price-eod/full", {
        symbol: ticker,
        from,
        to,
    });

    const rows = await fetchJson(url, {
        maxRetries: 3,
        retryDelayMs: 60_000,
    });

    return normalizeFmpRows(Array.isArray(rows) ? rows : []);
}

function getPrice(row) {
    // V1: Wir verwenden close als messbaren Tages-Schlusskurs.
    // adjClose kann später ergänzt werden, falls Splits/Dividenden relevant werden.
    return row?.close ?? null;
}

function roundNumber(value, decimals = 4) {
    if (typeof value !== "number" || Number.isNaN(value)) return null;
    return Number(value.toFixed(decimals));
}

function calculateReturnPct(currentPrice, basePrice) {
    if (
        typeof currentPrice !== "number" ||
        typeof basePrice !== "number" ||
        basePrice === 0
    ) {
        return null;
    }

    return roundNumber(((currentPrice - basePrice) / basePrice) * 100, 4);
}

function offsetToPriceField(offset) {
    if (offset === 0) return "priceD0";
    return `priceDMinus${Math.abs(offset)}`;
}

function offsetToReturnField(offset) {
    if (offset === 0) return "returnD0FromD20Pct";
    return `returnDMinus${Math.abs(offset)}FromD20Pct`;
}

function findD0Index(priceRows, earningsDate) {
    // D0 = letzter verfügbarer Handelstag <= resolvedEarningsDate.
    // Falls Earnings auf Wochenende/Feiertag fällt, wird auf den letzten Handelstag davor gemappt.
    for (let i = priceRows.length - 1; i >= 0; i -= 1) {
        if (priceRows[i].date <= earningsDate) {
            return i;
        }
    }

    return -1;
}

function buildOffsetRows(priceRows, d0Index) {
    const result = {};

    for (const offset of preEarningsOffsets) {
        const index = d0Index + offset;

        result[offset] =
            index >= 0 && index < priceRows.length ? priceRows[index] : null;
    }

    return result;
}

function buildEmptyPriceFields() {
    const fields = {};

    for (const offset of preEarningsOffsets) {
        fields[offsetToPriceField(offset)] = null;
        fields[offsetToReturnField(offset)] = null;
    }

    return fields;
}

function calculateHighLowInWindow(offsetRows, basePrice) {
    const windowRows = preEarningsOffsets
        .map((offset) => ({
            offset,
            row: offsetRows[offset],
        }))
        .filter(({ row }) => row && typeof getPrice(row) === "number");

    if (windowRows.length === 0) {
        return {
            preEventHighPrice: null,
            preEventHighDate: null,
            preEventHighDayOffset: null,
            preEventHighReturnFromD20Pct: null,

            preEventLowPrice: null,
            preEventLowDate: null,
            preEventLowDayOffset: null,
            preEventLowReturnFromD20Pct: null,
        };
    }

    let high = windowRows[0];
    let low = windowRows[0];

    for (const item of windowRows) {
        const price = getPrice(item.row);
        const highPrice = getPrice(high.row);
        const lowPrice = getPrice(low.row);

        if (price > highPrice) high = item;
        if (price < lowPrice) low = item;
    }

    const highPrice = getPrice(high.row);
    const lowPrice = getPrice(low.row);

    return {
        preEventHighPrice: roundNumber(highPrice),
        preEventHighDate: high.row.date,
        preEventHighDayOffset: high.offset,
        preEventHighReturnFromD20Pct: calculateReturnPct(highPrice, basePrice),

        preEventLowPrice: roundNumber(lowPrice),
        preEventLowDate: low.row.date,
        preEventLowDayOffset: low.offset,
        preEventLowReturnFromD20Pct: calculateReturnPct(lowPrice, basePrice),
    };
}

function buildResolutionMap(earningsResolutionRows) {
    return new Map(earningsResolutionRows.map((row) => [row.analysisId, row]));
}

function buildShortlistRows(candidateRows, earningsResolutionRows) {
    const resolutionByAnalysisId = buildResolutionMap(earningsResolutionRows);

    return candidateRows
        .filter((candidate) => candidate.analysisReadiness === "READY")
        .map((candidate) => {
            const resolution = resolutionByAnalysisId.get(candidate.analysisId);

            return {
                candidate,
                resolution,
            };
        })
        .filter(({ resolution }) => {
            return (
                resolution &&
                resolution.earningsDateStatus === "FOUND" &&
                resolution.resolvedEarningsDate
            );
        });
}

function createBaseOutput(candidate, resolution, priceFetchedAt) {
    return {
        analysisId: candidate.analysisId ?? null,
        screeningId: candidate.screeningId ?? null,
        ticker: candidate.ticker ?? null,
        company: candidate.company ?? null,
        screeningDate: candidate.screeningDate ?? null,
        researchPeriod: candidate.researchPeriod ?? null,

        resolvedEarningsDate: resolution.resolvedEarningsDate ?? null,
        earningsTime: resolution.earningsTime ?? "UNKNOWN",
        earningsDateStatus: resolution.earningsDateStatus ?? null,
        earningsDateSource: resolution.earningsDateSource ?? null,

        preEventD20Date: null,
        preEventD20Price: null,

        ...buildEmptyPriceFields(),

        preEventHighPrice: null,
        preEventHighDate: null,
        preEventHighDayOffset: null,
        preEventHighReturnFromD20Pct: null,

        preEventLowPrice: null,
        preEventLowDate: null,
        preEventLowDayOffset: null,
        preEventLowReturnFromD20Pct: null,

        priceDataSource: "FMP",
        priceFetchedAt,
        priceDataStatus: "ERROR",
        priceDataQualityFlag: "NOT_PROCESSED",
        notes: null,
    };
}

function formatMissingOffset(offset) {
    return offset === 0 ? "D0" : `D_MINUS_${Math.abs(offset)}`;
}

async function buildPreEarningsRow(candidate, resolution) {
    const priceFetchedAt = new Date().toISOString();
    const baseOutput = createBaseOutput(candidate, resolution, priceFetchedAt);

    try {
        if (!candidate.ticker || !resolution.resolvedEarningsDate) {
            return {
                ...baseOutput,
                priceDataStatus: "ERROR",
                priceDataQualityFlag: "MISSING_TICKER_OR_EARNINGS_DATE",
                notes: "Price behavior skipped because ticker or resolved earnings date is missing.",
            };
        }

        const priceRows = await fetchFmpPriceRows(
            candidate.ticker,
            resolution.resolvedEarningsDate,
        );

        const today = new Date().toISOString().slice(0, 10);

        if (resolution.resolvedEarningsDate > today) {
            return {
                ...baseOutput,
                priceDataStatus: "PENDING",
                priceDataQualityFlag: "FUTURE_EVENT_PRICE_DATA_NOT_AVAILABLE",
                notes: "Resolved earnings date is in the future. Historical D-20 to D0 price behavior cannot be measured yet.",
            };
        }

        if (priceRows.length === 0) {
            return {
                ...baseOutput,
                priceDataStatus: "ERROR",
                priceDataQualityFlag: "PRICE_DATA_UNAVAILABLE",
                notes: "FMP returned no daily EOD price rows.",
            };
        }

        const d0Index = findD0Index(priceRows, resolution.resolvedEarningsDate);

        if (d0Index === -1) {
            return {
                ...baseOutput,
                priceDataStatus: "ERROR",
                priceDataQualityFlag: "D0_NOT_FOUND",
                notes: "No trading day found on or before resolved earnings date.",
            };
        }

        const offsetRows = buildOffsetRows(priceRows, d0Index);

        const d20Row = offsetRows[-20];
        const d20Price = getPrice(d20Row);
        const hasD20 = d20Row && typeof d20Price === "number";

        const priceFields = {};
        const returnFields = {};

        for (const offset of preEarningsOffsets) {
            const row = offsetRows[offset];
            const price = getPrice(row);

            priceFields[offsetToPriceField(offset)] =
                typeof price === "number" ? roundNumber(price) : null;

            returnFields[offsetToReturnField(offset)] =
                hasD20 && typeof price === "number"
                    ? calculateReturnPct(price, d20Price)
                    : null;
        }

        const emptyHighLowFields = {
            preEventHighPrice: null,
            preEventHighDate: null,
            preEventHighDayOffset: null,
            preEventHighReturnFromD20Pct: null,

            preEventLowPrice: null,
            preEventLowDate: null,
            preEventLowDayOffset: null,
            preEventLowReturnFromD20Pct: null,
        };

        const highLowFields = hasD20
            ? calculateHighLowInWindow(offsetRows, d20Price)
            : emptyHighLowFields;

        const missingOffsets = preEarningsOffsets.filter(
            (offset) => !offsetRows[offset],
        );

        let priceDataStatus = "OK";
        let priceDataQualityFlag = "COMPLETE";
        let notes = "Pre-event price behavior measured successfully.";

        if (!hasD20) {
            priceDataStatus = "PARTIAL";
            priceDataQualityFlag = "MISSING_D_MINUS_20";
            notes =
                "Pre-event price behavior measured, but D-20 baseline is missing. Returns and High/Low returns could not be calculated.";
        } else if (missingOffsets.length > 0) {
            priceDataStatus = "PARTIAL";
            priceDataQualityFlag = `MISSING_OFFSETS_${missingOffsets
                .map(formatMissingOffset)
                .join("_")}`;
            notes = `Pre-event price behavior measured with missing offsets: ${missingOffsets.join(
                ", ",
            )}.`;
        }

        return {
            ...baseOutput,

            preEventD20Date: d20Row?.date ?? null,
            preEventD20Price:
                typeof d20Price === "number" ? roundNumber(d20Price) : null,

            ...priceFields,
            ...returnFields,
            ...highLowFields,

            priceDataStatus,
            priceDataQualityFlag,
            notes,
        };
    } catch (error) {
        const errorMessage =
            error instanceof Error ? error.message : String(error);

        return {
            ...baseOutput,
            priceDataStatus: "ERROR",
            priceDataQualityFlag: "PRICE_FETCH_OR_PROCESSING_ERROR",
            notes: errorMessage,
        };
    }
}

async function buildPreEarningsBehavior() {
    const candidateScoreJson = readJson(INPUT_CANDIDATE_SCORE_PATH);
    const earningsResolutionJson = readJson(INPUT_EARNINGS_RESOLUTION_PATH);

    const candidateRows = candidateScoreJson.data ?? [];
    const earningsResolutionRows = earningsResolutionJson.data ?? [];

    const shortlistRows = buildShortlistRows(
        candidateRows,
        earningsResolutionRows,
    );

    const outputRows = [];

    for (const { candidate, resolution } of shortlistRows) {
        console.log(
            `Lade FMP Pre-Earnings Preise für ${candidate.ticker} (${resolution.resolvedEarningsDate}) ...`,
        );

        const row = await buildPreEarningsRow(candidate, resolution);
        outputRows.push(row);
    }

    const output = {
        meta: {
            createdAt: new Date().toISOString(),
            ...preEarningsOutputMeta,
            inputCandidateScoreFile: INPUT_CANDIDATE_SCORE_PATH,
            inputEarningsResolutionFile: INPUT_EARNINGS_RESOLUTION_PATH,
            rowCountCandidateScore: candidateRows.length,
            rowCountEarningsResolution: earningsResolutionRows.length,
            rowCountShortlist: shortlistRows.length,
            rowCountOutput: outputRows.length,
        },
        data: outputRows,
        diagnostics: {
            countsByPriceDataStatus: outputRows.reduce((acc, row) => {
                const key = row.priceDataStatus ?? "UNKNOWN";
                acc[key] = (acc[key] ?? 0) + 1;
                return acc;
            }, {}),
            countsByPriceDataQualityFlag: outputRows.reduce((acc, row) => {
                const key = row.priceDataQualityFlag ?? "UNKNOWN";
                acc[key] = (acc[key] ?? 0) + 1;
                return acc;
            }, {}),
        },
    };

    writeJson(OUTPUT_PATH, output);

    console.log("Historical Pre-Event Price Behavior created:");
    console.log(`Candidate Score rows: ${candidateRows.length}`);
    console.log(`Earnings Resolution rows: ${earningsResolutionRows.length}`);
    console.log(`Shortlist rows: ${shortlistRows.length}`);
    console.log(`Output rows: ${outputRows.length}`);
    console.log(`Output: ${OUTPUT_PATH}`);
}

buildPreEarningsBehavior().catch((error) => {
    console.error("Failed to build pre-earnings behavior:", error);
    process.exit(1);
});
