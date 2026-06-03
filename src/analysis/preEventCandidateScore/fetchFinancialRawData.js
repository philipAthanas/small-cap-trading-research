/**
 * fetchFinancialRawData.js
 *
 * Zweck:
 * - lädt Financial-Raw-KPIs für den Pre_Event_Candidate_Score
 * - nutzt quartalsweise FMP-Statements
 * - wählt nur das neueste Quartal, das zum screeningDate bereits bekannt war
 * - verhindert Look-ahead Bias über acceptedDate
 *
 * Keine Score-Logik.
 * Keine Excel-Logik.
 */
import { governedFetch } from "../../api/requestGovernor.js";

const FMP_BASE_URL = "https://financialmodelingprep.com";

function buildUrl(endpoint, params = {}, apiKey) {
    const url = new URL(`${FMP_BASE_URL}${endpoint}`);

    Object.entries({
        ...params,
        apikey: apiKey,
    }).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, value);
        }
    });

    return url.toString();
}

async function fetchJson(url) {
    const response = await governedFetch("fmp", url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} für ${url}`);
    }

    return response.json();
}

function toNumberOrNull(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const numberValue = Number(value);

    return Number.isFinite(numberValue) ? numberValue : null;
}

function parseDate(value) {
    if (!value) {
        return null;
    }

    const normalizedValue = String(value).replace(" ", "T");
    const date = new Date(normalizedValue);

    return Number.isNaN(date.getTime()) ? null : date;
}

function isKnownBeforeScreeningDate(financialAcceptedDate, screeningDate) {
    const accepted = parseDate(financialAcceptedDate);
    const decision = parseDate(screeningDate);

    if (!accepted || !decision) {
        return false;
    }

    return accepted <= decision;
}

function getKnownRowsSortedByAcceptedDate(rows, screeningDate) {
    if (!Array.isArray(rows)) {
        return [];
    }

    return rows
        .filter((row) => row.acceptedDate)
        .filter((row) =>
            isKnownBeforeScreeningDate(row.acceptedDate, screeningDate),
        )
        .sort((a, b) => {
            const dateA = parseDate(a.acceptedDate);
            const dateB = parseDate(b.acceptedDate);

            return dateB - dateA;
        });
}

function selectLatestKnownQuarter(rows, screeningDate) {
    return getKnownRowsSortedByAcceptedDate(rows, screeningDate)[0] ?? null;
}

function selectLatestKnownQuarters(rows, screeningDate, count = 4) {
    return getKnownRowsSortedByAcceptedDate(rows, screeningDate).slice(
        0,
        count,
    );
}

function sumField(rows, fieldName) {
    if (!Array.isArray(rows) || rows.length === 0) {
        return null;
    }

    const values = rows
        .map((row) => toNumberOrNull(row[fieldName]))
        .filter((value) => value !== null);

    if (values.length === 0) {
        return null;
    }

    return values.reduce((sum, value) => sum + value, 0);
}

function mapQuarterMeta(rows) {
    if (!Array.isArray(rows)) {
        return [];
    }

    return rows.map((row) => ({
        date: row.date ?? null,
        fiscalYear: row.fiscalYear ?? null,
        period: row.period ?? null,
        acceptedDate: row.acceptedDate ?? null,
    }));
}

export async function fetchFinancialRawData({ ticker, apiKey, screeningDate }) {
    if (!ticker) {
        throw new Error("Ticker fehlt für fetchFinancialRawData.");
    }

    if (!apiKey) {
        throw new Error("FMP_API_KEY fehlt.");
    }

    if (!screeningDate) {
        throw new Error("screeningDate fehlt für fetchFinancialRawData.");
    }

    const normalizedTicker = String(ticker).trim().toUpperCase();

    const statementParams = {
        symbol: normalizedTicker,
        period: "quarter",
        limit: 8,
    };

    const incomeStatementUrl = buildUrl(
        "/stable/income-statement",
        statementParams,
        apiKey,
    );

    const balanceSheetUrl = buildUrl(
        "/stable/balance-sheet-statement",
        statementParams,
        apiKey,
    );

    const cashFlowStatementUrl = buildUrl(
        "/stable/cash-flow-statement",
        statementParams,
        apiKey,
    );

    const incomeStatementRows = await fetchJson(incomeStatementUrl);
    const balanceSheetRows = await fetchJson(balanceSheetUrl);
    const cashFlowStatementRows = await fetchJson(cashFlowStatementUrl);

    const incomeStatement = selectLatestKnownQuarter(
        incomeStatementRows,
        screeningDate,
    );

    const balanceSheet = selectLatestKnownQuarter(
        balanceSheetRows,
        screeningDate,
    );

    const cashFlowStatement = selectLatestKnownQuarter(
        cashFlowStatementRows,
        screeningDate,
    );

    const incomeStatementTtmRows = selectLatestKnownQuarters(
        incomeStatementRows,
        screeningDate,
        4,
    );

    const cashFlowStatementTtmRows = selectLatestKnownQuarters(
        cashFlowStatementRows,
        screeningDate,
        4,
    );

    const cashAndEquivalents = toNumberOrNull(
        balanceSheet?.cashAndCashEquivalents,
    );

    const totalDebt = toNumberOrNull(balanceSheet?.totalDebt);

    const netCash =
        cashAndEquivalents !== null && totalDebt !== null
            ? cashAndEquivalents - totalDebt
            : null;

    const revenueQuarter = toNumberOrNull(incomeStatement?.revenue);

    const operatingIncomeQuarter = toNumberOrNull(
        incomeStatement?.operatingIncome,
    );

    const freeCashFlowQuarter = toNumberOrNull(cashFlowStatement?.freeCashFlow);

    const revenueTtm = sumField(incomeStatementTtmRows, "revenue");

    const netCashRatio =
        netCash !== null && revenueTtm ? netCash / revenueTtm : null;

    const grossProfitTtm = sumField(incomeStatementTtmRows, "grossProfit");

    const operatingIncomeTtm = sumField(
        incomeStatementTtmRows,
        "operatingIncome",
    );

    const freeCashFlowTtm = sumField(cashFlowStatementTtmRows, "freeCashFlow");

    const cashBurnProxy =
        cashAndEquivalents !== null &&
        freeCashFlowTtm !== null &&
        freeCashFlowTtm < 0
            ? cashAndEquivalents / Math.abs(freeCashFlowTtm)
            : null;

    const operatingMarginTtm =
        operatingIncomeTtm !== null && revenueTtm
            ? operatingIncomeTtm / revenueTtm
            : null;

    const grossMarginTtm =
        grossProfitTtm !== null && revenueTtm
            ? grossProfitTtm / revenueTtm
            : null;

    const financialAcceptedDate =
        incomeStatement?.acceptedDate ??
        balanceSheet?.acceptedDate ??
        cashFlowStatement?.acceptedDate ??
        null;

    const financialPeriodEndDate =
        incomeStatement?.date ??
        balanceSheet?.date ??
        cashFlowStatement?.date ??
        null;

    const financialPeriod =
        incomeStatement?.period ??
        balanceSheet?.period ??
        cashFlowStatement?.period ??
        null;

    const financialFiscalYear =
        incomeStatement?.fiscalYear ??
        balanceSheet?.fiscalYear ??
        cashFlowStatement?.fiscalYear ??
        null;

    const financialDataKnownAtScreening =
        financialAcceptedDate !== null
            ? isKnownBeforeScreeningDate(financialAcceptedDate, screeningDate)
            : false;

    return {
        ticker: normalizedTicker,

        cashAndEquivalents,
        totalDebt,
        netCash,
        netCashRatio,

        revenueQuarter,
        revenueTtm,

        freeCashFlowQuarter,
        freeCashFlowTtm,
        cashBurnProxy,

        operatingIncomeQuarter,
        operatingIncomeTtm,
        operatingMarginTtm,
        grossMarginTtm,

        financialPeriodEndDate,
        financialPeriod,
        financialFiscalYear,
        financialAcceptedDate,
        financialDataFrequency: "quarter",
        financialDataKnownAtScreening,
        financialTtmQuarterCount: incomeStatementTtmRows.length,
        financialTtmQuarters: mapQuarterMeta(incomeStatementTtmRows),

        dataSource: "FMP",
        fetchedAt: new Date().toISOString(),

        rawAvailability: {
            incomeStatement: Boolean(incomeStatement),
            balanceSheet: Boolean(balanceSheet),
            cashFlowStatement: Boolean(cashFlowStatement),
            incomeStatementTtmQuarters: incomeStatementTtmRows.length,
            cashFlowStatementTtmQuarters: cashFlowStatementTtmRows.length,
            hasFullTtmData:
                incomeStatementTtmRows.length === 4 &&
                cashFlowStatementTtmRows.length === 4,
        },
    };
}
