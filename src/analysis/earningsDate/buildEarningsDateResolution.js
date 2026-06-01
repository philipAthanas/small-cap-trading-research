import fs from "fs";
import path from "path";
import { resolveEarningsDate } from "./resolveEarningsDate.js";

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

function isShortlistCandidate(row) {
    const value = row.nextStageEligible;

    if (value === true) {
        return true;
    }

    if (typeof value === "string") {
        const normalizedValue = value.trim().toUpperCase();

        return ["YES", "TRUE", "Y", "1"].includes(normalizedValue);
    }

    if (typeof value === "number") {
        return value === 1;
    }

    return false;
}

async function resolveFromExistingInput(row, resolvedAt) {
    const hasEarningsDate = Boolean(row.earningsDate);

    if (hasEarningsDate) {
        return {
            screeningId: row.screeningId ?? null,
            analysisId: row.analysisId ?? null,
            ticker: row.ticker ?? null,
            company: row.company ?? null,

            screeningDate: row.screeningDate ?? null,
            researchPeriod: row.researchPeriod ?? null,

            inputEarningsDate: row.earningsDate ?? null,
            resolvedEarningsDate: row.earningsDate,
            earningsTime: row.earningsTime ?? "UNKNOWN",

            earningsDateStatus: "FOUND",
            earningsDateSource: "INPUT",
            earningsDateConfidence: row.earningsTime ? "HIGH" : "MEDIUM",

            providerAgreement: false,
            cacheHit: false,
            resolvedAt,

            notes: "Earnings date already existed in input data.",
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

    return {
        screeningId: row.screeningId ?? null,
        analysisId: row.analysisId ?? null,
        ticker: row.ticker ?? null,
        company: row.company ?? null,

        screeningDate: row.screeningDate ?? null,
        researchPeriod: row.researchPeriod ?? null,

        inputEarningsDate: null,
        resolvedEarningsDate: providerResult.resolvedEarningsDate,
        earningsTime: providerResult.earningsTime,

        earningsDateStatus: providerResult.earningsDateStatus,
        earningsDateSource: providerResult.earningsDateSource,
        earningsDateConfidence: providerResult.earningsDateConfidence,

        providerAgreement: providerResult.providerAgreement,
        cacheHit: providerResult.cacheHit ?? false,
        resolvedAt,

        notes: providerResult.error
            ? providerResult.error
            : "Earnings date resolved by external provider.",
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

    const shortlistRows = rows.filter(isShortlistCandidate);

    const resultRows = [];

    for (const row of shortlistRows) {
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
            rowCountShortlist: shortlistRows.length,
            rowCountOutput: resultRows.length,
            note: "Earnings-date resolution for shortlist candidates using external provider when input earnings date is missing.",
        },
        data: resultRows,
    };

    writeJsonFile(OUTPUT_PATH, output);

    console.log("Earnings Date Resolution created:");
    console.log(`Input rows: ${rows.length}`);
    console.log(`Shortlist rows: ${shortlistRows.length}`);
    console.log(`Output rows: ${resultRows.length}`);
    console.log(`Saved to: ${OUTPUT_PATH}`);
}

buildEarningsDateResolution().catch((error) => {
    console.error(error);
    process.exit(1);
});
