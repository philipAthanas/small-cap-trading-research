import fs from "fs";
import path from "path";
import { resolveEarningsDate } from "./resolveEarningsDate.js";
import { config } from "../../config.js";

const INPUT_PATH = path.resolve("output/pre_event_candidate_score.json");
const OUTPUT_PATH = path.resolve("output/earnings_date_resolution.json");

function readJsonFile(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Input file not found: ${filePath}`);
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
}

function writeJsonFile(filePath, data) {
    const outputDir = path.dirname(filePath);

    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function getRows(json) {
    if (Array.isArray(json)) {
        return json;
    }

    if (json && Array.isArray(json.data)) {
        return json.data;
    }

    throw new Error(
        "Expected input JSON to be an array or an object with a data array.",
    );
}

// function isShortlistCandidate(row) {
//     const value = row.nextStageEligible;

//     if (value === true) {
//         return true;
//     }

//     if (typeof value === "string") {
//         const normalizedValue = value.trim().toUpperCase();

//         return ["YES", "TRUE", "Y", "1"].includes(normalizedValue);
//     }

//     if (typeof value === "number") {
//         return value === 1;
//     }

//     return false;
// }

function isResearchCandidate(row) {
    const value = row.analysisReadiness;

    if (typeof value === "string") {
        return value.trim().toUpperCase() === "READY";
    }

    return false;
}

function isDateWithinEarningsWindow(dateString) {
    if (!dateString) {
        return false;
    }

    const { earningsWindowStart, earningsWindowEnd } = config.research;

    if (!earningsWindowStart || !earningsWindowEnd) {
        return true;
    }

    return dateString >= earningsWindowStart && dateString <= earningsWindowEnd;
}

async function resolveFromExistingInput(row, resolvedAt) {
    const hasEarningsDate = Boolean(row.earningsDate);

    if (hasEarningsDate) {
        const isWithinEarningsWindow = isDateWithinEarningsWindow(
            row.earningsDate,
        );

        return {
            screeningId: row.screeningId ?? null,
            analysisId: row.analysisId ?? null,
            ticker: row.ticker ?? null,
            company: row.company ?? null,

            screeningDate: row.screeningDate ?? null,
            researchPeriod: row.researchPeriod ?? null,

            inputEarningsDate: row.earningsDate ?? null,
            resolvedEarningsDate: isWithinEarningsWindow
                ? row.earningsDate
                : null,
            earningsTime: isWithinEarningsWindow
                ? row.earningsTime ?? "UNKNOWN"
                : "UNKNOWN",

            earningsDateStatus: isWithinEarningsWindow
                ? "FOUND"
                : "OUT_OF_EARNINGS_WINDOW",
            earningsDateSource: "INPUT",
            earningsDateConfidence: isWithinEarningsWindow
                ? row.earningsTime
                    ? "HIGH"
                    : "MEDIUM"
                : "LOW",

            providerAgreement: false,
            cacheHit: false,
            resolvedAt,

            notes: isWithinEarningsWindow
                ? "Earnings date already existed in input data."
                : `Input earnings date ${row.earningsDate} is outside earnings window ${config.research.earningsWindowStart} to ${config.research.earningsWindowEnd}.`,
        };
    }

    const referenceDate = row.screeningDate;

    if (!referenceDate) {
        return {
            screeningId: row.screeningId ?? null,
            analysisId: row.analysisId ?? null,
            ticker: row.ticker ?? null,
            company: row.company ?? null,

            screeningDate: null,
            researchPeriod: row.researchPeriod ?? null,

            inputEarningsDate: null,
            resolvedEarningsDate: null,
            earningsTime: "UNKNOWN",

            earningsDateStatus: "MISSING",
            earningsDateSource: null,
            earningsDateConfidence: "LOW",

            providerAgreement: false,
            cacheHit: false,
            resolvedAt,

            notes: "Missing screeningDate; earnings date resolution skipped.",
        };
    }

    const providerResult = await resolveEarningsDate({
        ticker: row.ticker,
        company: row.company,
        referenceDate,
        provider: "EARNINGS_API",
    });

    const isWithinEarningsWindow = isDateWithinEarningsWindow(
        providerResult.resolvedEarningsDate,
    );

    return {
        screeningId: row.screeningId ?? null,
        analysisId: row.analysisId ?? null,
        ticker: row.ticker ?? null,
        company: row.company ?? null,

        screeningDate: row.screeningDate ?? null,
        researchPeriod: row.researchPeriod ?? null,

        inputEarningsDate: null,
        resolvedEarningsDate: isWithinEarningsWindow
            ? providerResult.resolvedEarningsDate
            : null,
        earningsTime: isWithinEarningsWindow
            ? providerResult.earningsTime
            : "UNKNOWN",

        earningsDateStatus: isWithinEarningsWindow
            ? providerResult.earningsDateStatus
            : "OUT_OF_EARNINGS_WINDOW",
        earningsDateSource: providerResult.earningsDateSource,
        earningsDateConfidence: isWithinEarningsWindow
            ? providerResult.earningsDateConfidence
            : "LOW",

        providerAgreement: providerResult.providerAgreement,
        cacheHit: providerResult.cacheHit ?? false,
        resolvedAt,

        notes: isWithinEarningsWindow
            ? providerResult.error
                ? providerResult.error
                : "Earnings date resolved by external provider."
            : `Resolved earnings date ${providerResult.resolvedEarningsDate} is outside earnings window ${config.research.earningsWindowStart} to ${config.research.earningsWindowEnd}.`,
    };
}

async function buildEarningsDateResolution() {
    const inputJson = readJsonFile(INPUT_PATH);
    const rows = getRows(inputJson);

    console.log("Input rows:", rows.length);

    if (rows.length > 0) {
        console.log("First row keys:");
        console.log(Object.keys(rows[0]));

        console.log("First row full object:");
        console.log(JSON.stringify(rows[0], null, 2));
    }

    const nextStageValues = rows.map((row) => row.nextStageEligible);

    console.log("nextStageEligible values:");
    console.log(nextStageValues);

    const resolvedAt = new Date().toISOString();

    // Für nextStageEligible mit aktivem Scoring Wert
    // const shortlistRows = rows.filter(isShortlistCandidate);
    const researchRows = rows.filter(isResearchCandidate);

    const resultRows = [];

    // for (const row of shortlistRows) {
    for (const row of researchRows) {
        console.log(`Resolving earnings date for ${row.ticker}...`);

        const resultRow = await resolveFromExistingInput(row, resolvedAt);

        resultRows.push(resultRow);
    }

    const output = {
        meta: {
            createdAt: resolvedAt,
            source: "EARNINGS_DATE_RESOLUTION",
            inputFile: INPUT_PATH,
            rowCountInput: rows.length,
            rowCountResearchCandidates: researchRows.length,
            rowCountOutput: resultRows.length,
            earningsWindowStart: config.research.earningsWindowStart ?? null,
            earningsWindowEnd: config.research.earningsWindowEnd ?? null,
            note: "Earnings-date resolution for all READY research candidates. Resolved dates outside the configured earnings window are marked OUT_OF_EARNINGS_WINDOW and excluded from price-window processing.",
        },
        data: resultRows,
    };

    writeJsonFile(OUTPUT_PATH, output);

    console.log("Earnings Date Resolution created:");
    console.log(`Input rows: ${rows.length}`);
    // console.log(`Shortlist rows: ${shortlistRows.length}`);
    console.log(`Research candidate rows: ${researchRows.length}`);
    console.log(`Output rows: ${resultRows.length}`);
    console.log(`Saved to: ${OUTPUT_PATH}`);
}

buildEarningsDateResolution().catch((error) => {
    console.error(error);
    process.exit(1);
});
