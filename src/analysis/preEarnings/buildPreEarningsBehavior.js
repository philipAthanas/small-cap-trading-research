/**
 * buildPreEarningsBehavior.js
 *
 * Zweck:
 * - liest output/pre_event_candidate_score.json
 * - berechnet für jeden Kandidaten echte US-Handelstage für D-20/D-10/D-5/D-1/D0
 * - erzeugt output/pre_earnings_behavior.json
 *
 * Noch nicht enthalten:
 * - keine Preislogik
 * - keine Returns
 */

import fs from "node:fs/promises";
import path from "node:path";
import {
    getTradingDayOnOrAfter,
    getTradingDayWindow,
} from "../calendar/usMarketCalendar.js";
import {
    preEarningsOffsets,
    preEarningsOutputFields,
} from "./preEarningsSchema.js";

const INPUT_PATH = path.resolve("output/pre_event_candidate_score.json");
const OUTPUT_PATH = path.resolve("output/pre_earnings_behavior.json");

async function readCandidateScoreRows(filePath) {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
        throw new Error(
            "pre_event_candidate_score.json enthält kein data-Array.",
        );
    }

    return parsed.data;
}

async function writeJson(filePath, payload) {
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
}

function mapTradingWindowFields(tradingWindow) {
    return {
        dateDMinus20: tradingWindow["D-20"],
        dateDMinus10: tradingWindow["D-10"],
        dateDMinus5: tradingWindow["D-5"],
        dateDMinus1: tradingWindow["D-1"],
        dateD0: tradingWindow["D+0"],
    };
}

function buildPreEarningsRow(candidate) {
    if (!candidate.earningsDate) {
        return {
            analysisId: candidate.analysisId,
            screeningId: candidate.screeningId,
            ticker: candidate.ticker,
            company: candidate.company,
            earningsDate: candidate.earningsDate,
            d0TradingDate: null,

            dateDMinus20: null,
            dateDMinus10: null,
            dateDMinus5: null,
            dateDMinus1: null,
            dateD0: null,

            priceDMinus20: null,
            priceDMinus10: null,
            priceDMinus5: null,
            priceDMinus1: null,
            priceD0: null,

            returnDMinus20ToD0: null,
            returnDMinus10ToD0: null,
            returnDMinus5ToD0: null,
            returnDMinus1ToD0: null,

            preEarningsRunupProfile: "NOT_AVAILABLE",
            preEarningsDataQualityFlag: "MISSING_EARNINGS_DATE",
        };
    }

    const d0TradingDate = getTradingDayOnOrAfter(candidate.earningsDate);
    const tradingWindow = getTradingDayWindow(
        candidate.earningsDate,
        preEarningsOffsets,
    );

    return {
        analysisId: candidate.analysisId,
        screeningId: candidate.screeningId,
        ticker: candidate.ticker,
        company: candidate.company,
        earningsDate: candidate.earningsDate,
        d0TradingDate,

        ...mapTradingWindowFields(tradingWindow),

        priceDMinus20: null,
        priceDMinus10: null,
        priceDMinus5: null,
        priceDMinus1: null,
        priceD0: null,

        returnDMinus20ToD0: null,
        returnDMinus10ToD0: null,
        returnDMinus5ToD0: null,
        returnDMinus1ToD0: null,

        preEarningsRunupProfile: "PENDING_PRICE_DATA",
        preEarningsDataQualityFlag: "DATES_READY",
    };
}

function validateOutputFields(row) {
    const missingFields = preEarningsOutputFields.filter(
        (fieldName) => !(fieldName in row),
    );

    if (missingFields.length > 0) {
        throw new Error(
            `Pre-Earnings-Output fehlt Felder: ${missingFields.join(", ")}`,
        );
    }
}

async function main() {
    const candidateRows = await readCandidateScoreRows(INPUT_PATH);
    const preEarningsRows = candidateRows.map(buildPreEarningsRow);

    preEarningsRows.forEach(validateOutputFields);

    const output = {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildPreEarningsBehavior.js",
            inputPath: INPUT_PATH,
            rowCount: preEarningsRows.length,
            offsets: preEarningsOffsets,
            note: "Mock output with trading-day dates only; prices and returns not implemented yet.",
        },
        data: preEarningsRows,
    };

    await writeJson(OUTPUT_PATH, output);

    console.log(`Pre-Earnings Behavior erzeugt: ${OUTPUT_PATH}`);
    console.log(`Zeilen: ${preEarningsRows.length}`);
}

main().catch((error) => {
    console.error("Fehler beim Aufbau der Pre-Earnings Behavior Daten:");
    console.error(error);
    process.exit(1);
});
