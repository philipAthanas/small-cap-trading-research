import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fetchFinancialRawData } from "./fetchFinancialRawData.js";
import { scoreConfig } from "./scoreConfig.js";

const INPUT_PATH = path.resolve("output/screening.json");
const OUTPUT_PATH = path.resolve("output/pre_event_candidate_score.json");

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
    const analysisReadiness = row.analysisReadiness ?? "PIPELINE_ERROR";
    const analysisId = `AN_${row.screeningId}`;

    return {
        analysisId,
        screeningId: row.screeningId,
        ticker: row.ticker,
        company: row.company,
        sector: row.sector ?? null,
        industry: row.industry ?? null,
        screeningDate: row.screeningDate ?? null,
        researchPeriod: row.researchPeriod ?? null,
        earningsDate: row.earningsDate ?? null,

        analysisReadiness,
        filterReason: row.filterReason,

        marketCap: row.marketCap,
        price: row.price,
        avgDailyDollarVolume: row.avgDailyDollarVolume,
        revenueGrowthYoY: row.revenueGrowthYoY,

        priceFloorPass: row.priceFloorPass,
        liquidityPass: row.liquidityPass,
        marketCapPass: row.marketCapPass,
        universePass: row.universePass,
        coverageQualityFlag: row.coverageQualityFlag,

        screeningDataSource: row.screeningDataSource ?? null,
        earningsDateSource: row.earningsDateSource ?? null,
        screeningFetchedAt: row.fetchedAt,
    };
}

async function enrichCandidateWithFinancials(candidate, apiKey) {
    const financialRawData = await fetchFinancialRawData({
        ticker: candidate.ticker,
        apiKey,
        screeningDate: candidate.screeningDate,
    });

    const enrichedCandidate = {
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

    return {
        ...enrichedCandidate,
        ...buildBinarySignals(enrichedCandidate),
    };
}

function buildBinarySignals(candidate) {
    const { thresholds, scoreZones } = scoreConfig;

    const growthSignal =
        candidate.revenueGrowthYoY !== null &&
        candidate.revenueGrowthYoY >= thresholds.revenueGrowthYoYMin
            ? 1
            : 0;

    const netCashSignal =
        candidate.netCash !== null && candidate.netCash > thresholds.netCashMin
            ? 1
            : 0;

    const netCashRatioSignal =
        candidate.netCashRatio !== null &&
        candidate.netCashRatio >= thresholds.netCashRatioMin
            ? 1
            : 0;

    const freeCashFlowToRevenue =
        candidate.freeCashFlowTtm !== null && candidate.revenueTtm
            ? candidate.freeCashFlowTtm / candidate.revenueTtm
            : null;

    const cashFlowQualitySignal =
        freeCashFlowToRevenue !== null &&
        freeCashFlowToRevenue >= thresholds.freeCashFlowToRevenueMin
            ? 1
            : 0;

    const operatingDisciplineSignal =
        candidate.operatingMarginTtm !== null &&
        candidate.operatingMarginTtm >= thresholds.operatingMarginTtmMin
            ? 1
            : 0;

    const grossMarginSignal =
        candidate.grossMarginTtm !== null &&
        candidate.grossMarginTtm >= thresholds.grossMarginTtmMin
            ? 1
            : 0;

    const cashRunwaySignal =
        candidate.freeCashFlowTtm !== null &&
        (candidate.freeCashFlowTtm >= 0 ||
            (candidate.cashBurnProxy !== null &&
                candidate.cashBurnProxy >= thresholds.cashBurnProxyMin))
            ? 1
            : 0;

    const liquiditySignal = candidate.liquidityPass === true ? 1 : 0;

    const priceFloorSignal = candidate.priceFloorPass === true ? 1 : 0;

    const signals = {
        growthSignal,
        netCashSignal,
        netCashRatioSignal,
        cashFlowQualitySignal,
        operatingDisciplineSignal,
        grossMarginSignal,
        cashRunwaySignal,
        liquiditySignal,
        priceFloorSignal,
    };

    const rawSignalScore = Object.values(signals).reduce(
        (sum, value) => sum + value,
        0,
    );

    const normalizedScore = (rawSignalScore / 9) * 10;

    let scoreZone = "NEUTRAL";

    if (normalizedScore >= scoreZones.highMin) {
        scoreZone = "HIGH";
    } else if (normalizedScore <= scoreZones.lowMax) {
        scoreZone = "LOW";
    }

    function getDilutionRiskFlag() {
        return "NOT_AVAILABLE";
    }

    function getValuationContextFlag() {
        return "NOT_AVAILABLE";
    }

    function getFundingRiskFlag({ freeCashFlowTtm, cashBurnProxy }) {
        if (typeof freeCashFlowTtm !== "number") {
            return "UNKNOWN";
        }

        if (freeCashFlowTtm >= 0) {
            return "NO";
        }

        if (typeof cashBurnProxy !== "number") {
            return "UNKNOWN";
        }

        if (cashBurnProxy < 1.0) {
            return "YES";
        }

        return "NO";
    }

    function getBalanceSheetRiskFlag({ netCash, netCashRatio }) {
        if (typeof netCash !== "number") {
            return "UNKNOWN";
        }

        if (netCash < 0) {
            return "YES";
        }

        if (typeof netCashRatio === "number" && netCashRatio < 0) {
            return "YES";
        }

        return "NO";
    }

    const directionHypothesis = getDirectionHypothesis(scoreZone);
    const nextStageEligible = getNextStageEligible(scoreZone);

    const dilutionRiskFlag = getDilutionRiskFlag();

    const fundingRiskFlag = getFundingRiskFlag({
        freeCashFlowTtm: candidate.freeCashFlowTtm,
        cashBurnProxy: candidate.cashBurnProxy,
    });

    const valuationContextFlag = getValuationContextFlag();

    const balanceSheetRiskFlag = getBalanceSheetRiskFlag({
        netCash: candidate.netCash,
        netCashRatio: candidate.netCashRatio,
    });

    function getDirectionHypothesis(scoreZone) {
        if (scoreZone === "HIGH") {
            return "LONG_CANDIDATE";
        }

        if (scoreZone === "LOW") {
            return "SHORT_CANDIDATE";
        }

        return "NONE";
    }

    function getNextStageEligible(scoreZone) {
        if (scoreZone === "HIGH" || scoreZone === "LOW") {
            return "YES";
        }

        return "NO";
    }

    return {
        ...signals,
        freeCashFlowToRevenue,
        rawSignalScore,
        normalizedScore,
        scoreZone,
        directionHypothesis,
        nextStageEligible,
        dilutionRiskFlag,
        fundingRiskFlag,
        valuationContextFlag,
        balanceSheetRiskFlag,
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
        throw new Error("screening.json enthält kein data-Array.");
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

    console.log(`Candidate Score erzeugt: ${OUTPUT_PATH}`);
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
