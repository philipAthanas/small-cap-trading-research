import "dotenv/config";
import fs from "node:fs/promises";
import { fetchFinancialRawData } from "./fetchFinancialRawData.js";

const INPUT_PATH = "output/import_raw_screening.json";
const OUTPUT_PATH = "output/pre_event_candidate_score_test.json";

const INCLUDED_ANALYSIS_READINESS = new Set([
    "READY",
    "MANUAL_EARNINGS_CHECK",
    "TRADING_CONSTRAINT",
]);

function getAnalysisReadiness(row) {
    if (!row) {
        return "PIPELINE_ERROR";
    }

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

function buildCandidateRow(row) {
    const analysisReadiness = getAnalysisReadiness(row);

    return {
        screeningId: row.screeningId,
        ticker: row.ticker,
        company: row.company,
        earningsDate: row.earningsDate,

        analysisReadiness,
        filterReason: row.filterReason,

        marketCap: row.marketCap,
        price: row.price,
        avgDailyDollarVolume: row.avgDailyDollarVolume,
        revenueGrowthYoY: row.revenueGrowthYoY,

        priceFloorPass: row.priceFloorPass,
        liquidityPass: row.liquidityPass,
        universePass: row.universePass,
        coverageQualityFlag: row.coverageQualityFlag,

        dataSource: row.dataSource,
        screeningFetchedAt: row.fetchedAt,
    };
}

async function enrichCandidateWithFinancials(candidate, apiKey) {
    const financialRawData = await fetchFinancialRawData({
        ticker: candidate.ticker,
        apiKey,
        screeningDate: candidate.screeningFetchedAt,
    });

    return {
        ...candidate,

        cashAndEquivalents: financialRawData.cashAndEquivalents,
        totalDebt: financialRawData.totalDebt,
        netCash: financialRawData.netCash,
        netCashRatio: financialRawData.netCashRatio,

        revenueQuarter: financialRawData.revenueQuarter,
        revenueTtm: financialRawData.revenueTtm,

        freeCashFlowQuarter: financialRawData.freeCashFlowQuarter,
        freeCashFlowTtm: financialRawData.freeCashFlowTtm,
        cashBurnProxy: financialRawData.cashBurnProxy,

        operatingIncomeQuarter: financialRawData.operatingIncomeQuarter,
        operatingIncomeTtm: financialRawData.operatingIncomeTtm,
        operatingMarginTtm: financialRawData.operatingMarginTtm,
        grossMarginTtm: financialRawData.grossMarginTtm,

        financialPeriodEndDate: financialRawData.financialPeriodEndDate,
        financialPeriod: financialRawData.financialPeriod,
        financialFiscalYear: financialRawData.financialFiscalYear,
        financialAcceptedDate: financialRawData.financialAcceptedDate,
        financialDataFrequency: financialRawData.financialDataFrequency,
        financialDataKnownAtScreening:
            financialRawData.financialDataKnownAtScreening,
        financialTtmQuarterCount: financialRawData.financialTtmQuarterCount,
        financialTtmQuarters: financialRawData.financialTtmQuarters,

        financialDataSource: financialRawData.dataSource,
        financialFetchedAt: financialRawData.fetchedAt,
        hasFullTtmData: financialRawData.rawAvailability.hasFullTtmData,
    };
}

async function main() {
    const apiKey = process.env.FMP_API_KEY;

    if (!apiKey) {
        throw new Error("FMP_API_KEY fehlt in .env");
    }

    const fileContent = await fs.readFile(INPUT_PATH, "utf8");
    const screeningJson = JSON.parse(fileContent);

    if (!Array.isArray(screeningJson.data)) {
        throw new Error("import_raw_screening.json enthält kein data-Array.");
    }

    const allRows = screeningJson.data.map(buildCandidateRow);

    const includedCandidateRows = allRows.filter((row) =>
        INCLUDED_ANALYSIS_READINESS.has(row.analysisReadiness),
    );

    const includedRows = [];

    for (const candidate of includedCandidateRows) {
        console.log(`Lade Financial KPIs für ${candidate.ticker} ...`);

        const enrichedCandidate = await enrichCandidateWithFinancials(
            candidate,
            apiKey,
        );

        includedRows.push(enrichedCandidate);
    }

    const countsByAnalysisReadiness = allRows.reduce((acc, row) => {
        acc[row.analysisReadiness] = (acc[row.analysisReadiness] ?? 0) + 1;

        return acc;
    }, {});

    const output = {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildCandidateScore.js",
            inputPath: INPUT_PATH,
            totalInputRows: allRows.length,
            includedRows: includedRows.length,
            excludedRows: allRows.length - includedRows.length,
            includedAnalysisReadiness: Array.from(INCLUDED_ANALYSIS_READINESS),
        },
        data: includedRows,
        diagnostics: {
            countsByAnalysisReadiness,
        },
    };

    await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2), "utf8");

    console.log(`Candidate Score Testdaten erzeugt: ${OUTPUT_PATH}`);
    console.log("Input Rows:", output.meta.totalInputRows);
    console.log("Included Rows:", output.meta.includedRows);
    console.log("Excluded Rows:", output.meta.excludedRows);
    console.log("Counts:", output.diagnostics.countsByAnalysisReadiness);
}

main().catch((error) => {
    console.error("Fehler beim Aufbau der Candidate Score Daten:");
    console.error(error);
    process.exit(1);
});
