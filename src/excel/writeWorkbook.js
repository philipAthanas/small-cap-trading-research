/**
 * writeWorkbook.js
 *
 * Zweck:
 * - erzeugt eine neue Node-only Excel-Datei
 * - schreibt Import_Raw_Screening aus output/import_raw_screening.json
 * - schreibt Screening aus output/screening.json
 * - schreibt Pre_Event_Candidate_Score aus output/pre_event_candidate_score.json
 * - schreibt Pre_Event_Behavior aus output/historical_pre_event_price_behavior.json
 * - schreibt Post_Event_Behavior aus output/historical_post_event_price_behavior.json
 * - schreibt Pre_Post_Combined aus output/pre_post_behavior_preview.json
 *
 * Wichtig:
 * - keine alte Excel-Vorlage
 * - keine Excel-Formeln
 * - keine Business-Logik in Excel
 */

import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

const OUTPUT_EXCEL_PATH = config.excel.outputPath;

const INPUTS = {
    importRawScreening: "output/import_raw_screening.json",
    screening: "output/screening.json",
    candidateScore: "output/pre_event_candidate_score.json",
    preEventBehavior: "output/historical_pre_event_price_behavior.json",
    postEventBehavior: "output/historical_post_event_price_behavior.json",
    prePostCombined: "output/pre_post_behavior_preview.json",
};

const SHEETS = {
    importRawScreening: {
        name: "Import_Raw_Screening",
        title: "Import Raw Screening",
        description:
            "Node-only import sheet. Contains raw/import fields from fetchScreeningData.js.",
        headerRow: 4,
        firstDataRow: 5,
        columns: [
            { header: "screeningId", key: "screeningId" },
            { header: "ticker", key: "ticker" },
            { header: "company", key: "company" },
            { header: "sector", key: "sector" },
            { header: "industry", key: "industry" },
            { header: "screeningDate", key: "screeningDate" },
            { header: "researchPeriod", key: "researchPeriod" },
            { header: "earningsDate", key: "earningsDate" },
            { header: "marketCap", key: "marketCap" },
            { header: "price", key: "price" },
            { header: "averageVolume", key: "averageVolume" },
            { header: "revenueGrowthYoY", key: "revenueGrowthYoY" },
            { header: "avgDailyDollarVolume", key: "avgDailyDollarVolume" },
            { header: "screeningDataSource", key: "screeningDataSource" },
            { header: "earningsDateSource", key: "earningsDateSource" },
            { header: "fetchedAt", key: "fetchedAt" },
        ],
    },

    screening: {
        name: "Screening",
        title: "Screening",
        description:
            "Node-only screening sheet. Screening logic is calculated in buildScreening.js.",
        headerRow: 4,
        firstDataRow: 5,
        columns: [
            { header: "Screening ID", key: "screeningId" },
            { header: "Ticker", key: "ticker" },
            { header: "Company", key: "company" },
            { header: "Sector", key: "sector" },
            { header: "Industry", key: "industry" },
            { header: "Screening Date", key: "screeningDate" },
            { header: "Research Period", key: "researchPeriod" },
            { header: "Earnings Date", key: "earningsDate" },
            { header: "Market Cap", key: "marketCap" },
            { header: "Price", key: "price" },
            { header: "Average Volume", key: "averageVolume" },
            { header: "Avg Daily Dollar Volume", key: "avgDailyDollarVolume" },
            { header: "Revenue Growth YoY", key: "revenueGrowthYoY" },
            { header: "Price Floor Pass?", key: "priceFloorPass" },
            { header: "Liquidity Pass?", key: "liquidityPass" },
            { header: "Market Cap Pass?", key: "marketCapPass" },
            { header: "Universe Pass?", key: "universePass" },
            { header: "Filter Reason", key: "filterReason" },
            { header: "Coverage Quality Flag", key: "coverageQualityFlag" },
            { header: "Screening Data Source", key: "screeningDataSource" },
            { header: "Earnings Date Source", key: "earningsDateSource" },
            { header: "Last Update", key: "fetchedAt" },
            { header: "Analysis Readiness", key: "analysisReadiness" },
        ],
    },

    candidateScore: {
        name: "Pre_Event_Candidate_Score",
        title: "Pre-Event Candidate Score",
        description:
            "Node-only score sheet. Financial KPIs, binary signals and score fields are calculated in buildCandidateScore.js.",
        groupRow: 8,
        headerRow: 9,
        firstDataRow: 10,
        columns: [
            { header: "Analysis ID", key: "analysisId" },
            { header: "Screening ID", key: "screeningId" },
            { header: "Ticker", key: "ticker" },
            { header: "Company", key: "company" },
            { header: "Sector", key: "sector" },
            { header: "Industry", key: "industry" },
            { header: "Earnings Date", key: "earningsDate" },
            { header: "Analysis Readiness", key: "analysisReadiness" },
            { header: "Filter Reason", key: "filterReason" },
            { header: "Market Cap", key: "marketCap" },
            { header: "Price", key: "price" },
            { header: "Avg Daily Dollar Volume", key: "avgDailyDollarVolume" },
            { header: "Revenue Growth YoY", key: "revenueGrowthYoY" },
            { header: "Cash & Eq", key: "cashAndEquivalents" },
            { header: "Total Debt", key: "totalDebt" },
            { header: "Net Cash", key: "netCash" },
            { header: "Net Cash Ratio", key: "netCashRatio" },
            { header: "Revenue Base", key: "revenueTtm" },
            { header: "Free Cash Flow TTM", key: "freeCashFlowTtm" },
            { header: "Operating Income", key: "operatingIncomeTtm" },
            { header: "Operating Margin", key: "operatingMarginTtm" },
            { header: "Gross Margin", key: "grossMarginTtm" },
            { header: "Cash Burn Proxy", key: "cashBurnProxy" },
            { header: "Growth Signal (0/1)", key: "growthSignal" },
            { header: "Net Cash Positive (0/1)", key: "netCashSignal" },
            {
                header: "Net Cash Ratio Signal (0/1)",
                key: "netCashRatioSignal",
            },
            { header: "FCF Signal (0/1)", key: "cashFlowQualitySignal" },
            {
                header: "Operating Income/Margin Signal (0/1)",
                key: "operatingDisciplineSignal",
            },
            { header: "Gross Margin Signal (0/1)", key: "grossMarginSignal" },
            { header: "Cash Burn Signal (0/1)", key: "cashRunwaySignal" },
            { header: "Liquidity Signal (0/1)", key: "liquiditySignal" },
            { header: "Price Floor Signal (0/1)", key: "priceFloorSignal" },
            { header: "Dilution Risk Flag", key: "dilutionRiskFlag" },
            { header: "Funding Risk Flag", key: "fundingRiskFlag" },
            { header: "Valuation Context Flag", key: "valuationContextFlag" },
            { header: "Balance Sheet Risk Flag", key: "balanceSheetRiskFlag" },
            { header: "Raw Binary Score", key: "rawSignalScore" },
            {
                header: "Pre_Event_Candidate_Score (0-10)",
                key: "normalizedScore",
            },
            { header: "Score Zone", key: "scoreZone" },
            { header: "Direction Hypothesis", key: "directionHypothesis" },
            { header: "Next Stage Eligible", key: "nextStageEligible" },
        ],
        groups: [
            { label: "IDENTITY", from: 1, to: 6 },
            { label: "EVENT_READINESS", from: 7, to: 9 },
            { label: "TRADABILITY_RAW", from: 10, to: 12 },
            { label: "GROWTH_RAW", from: 13, to: 13 },
            { label: "FINANCIAL_RAW", from: 14, to: 23 },
            { label: "BINARY_SIGNALS", from: 24, to: 32 },
            { label: "RISK_CONTEXT_FLAGS", from: 33, to: 36 },
            { label: "PRE_EVENT_SCORE", from: 37, to: 38 },
            { label: "RESULT", from: 39, to: 41 },
        ],
    },

    preEventBehavior: {
        name: "Pre_Event_Behavior",
        title: "Pre-Event Behavior",
        description:
            "Node-only behavior sheet. Measures raw pre-earnings price behavior from D-20 to D0.",
        headerRow: 4,
        firstDataRow: 5,
        columns: [
            { header: "Analysis ID", key: "analysisId" },
            { header: "Screening ID", key: "screeningId" },
            { header: "Ticker", key: "ticker" },
            { header: "Company", key: "company" },
            { header: "Screening Date", key: "screeningDate" },
            { header: "Research Period", key: "researchPeriod" },
            { header: "Resolved Earnings Date", key: "resolvedEarningsDate" },
            { header: "Earnings Time", key: "earningsTime" },
            { header: "Earnings Date Status", key: "earningsDateStatus" },
            { header: "Earnings Date Source", key: "earningsDateSource" },

            { header: "Pre Event D20 Date", key: "preEventD20Date" },
            { header: "Pre Event D20 Price", key: "preEventD20Price" },

            { header: "Price D-20", key: "priceDMinus20" },
            {
                header: "Return D-20 from D-20 %",
                key: "returnDMinus20FromD20Pct",
            },
            { header: "Price D-15", key: "priceDMinus15" },
            {
                header: "Return D-15 from D-20 %",
                key: "returnDMinus15FromD20Pct",
            },
            { header: "Price D-10", key: "priceDMinus10" },
            {
                header: "Return D-10 from D-20 %",
                key: "returnDMinus10FromD20Pct",
            },
            { header: "Price D-7", key: "priceDMinus7" },
            {
                header: "Return D-7 from D-20 %",
                key: "returnDMinus7FromD20Pct",
            },
            { header: "Price D-5", key: "priceDMinus5" },
            {
                header: "Return D-5 from D-20 %",
                key: "returnDMinus5FromD20Pct",
            },
            { header: "Price D-4", key: "priceDMinus4" },
            {
                header: "Return D-4 from D-20 %",
                key: "returnDMinus4FromD20Pct",
            },
            { header: "Price D-3", key: "priceDMinus3" },
            {
                header: "Return D-3 from D-20 %",
                key: "returnDMinus3FromD20Pct",
            },
            { header: "Price D-2", key: "priceDMinus2" },
            {
                header: "Return D-2 from D-20 %",
                key: "returnDMinus2FromD20Pct",
            },
            { header: "Price D-1", key: "priceDMinus1" },
            {
                header: "Return D-1 from D-20 %",
                key: "returnDMinus1FromD20Pct",
            },
            { header: "Price D0", key: "priceD0" },
            { header: "Return D0 from D-20 %", key: "returnD0FromD20Pct" },

            { header: "Pre Event High Price", key: "preEventHighPrice" },
            { header: "Pre Event High Date", key: "preEventHighDate" },
            {
                header: "Pre Event High Day Offset",
                key: "preEventHighDayOffset",
            },
            {
                header: "Pre Event High Return from D-20 %",
                key: "preEventHighReturnFromD20Pct",
            },
            { header: "Pre Event Low Price", key: "preEventLowPrice" },
            { header: "Pre Event Low Date", key: "preEventLowDate" },
            { header: "Pre Event Low Day Offset", key: "preEventLowDayOffset" },
            {
                header: "Pre Event Low Return from D-20 %",
                key: "preEventLowReturnFromD20Pct",
            },

            { header: "Price Data Source", key: "priceDataSource" },
            { header: "Price Fetched At", key: "priceFetchedAt" },
            { header: "Price Data Status", key: "priceDataStatus" },
            { header: "Price Data Quality Flag", key: "priceDataQualityFlag" },
            { header: "Notes", key: "notes" },
        ],
    },

    postEventBehavior: {
        name: "Post_Event_Behavior",
        title: "Post-Event Behavior",
        description:
            "Node-only behavior sheet. Measures raw post-earnings price behavior from D0 to D+20.",
        headerRow: 4,
        firstDataRow: 5,
        columns: [
            { header: "Analysis ID", key: "analysisId" },
            { header: "Screening ID", key: "screeningId" },
            { header: "Ticker", key: "ticker" },
            { header: "Company", key: "company" },
            { header: "Screening Date", key: "screeningDate" },
            { header: "Research Period", key: "researchPeriod" },
            { header: "Resolved Earnings Date", key: "resolvedEarningsDate" },
            { header: "Earnings Time", key: "earningsTime" },
            { header: "Earnings Date Status", key: "earningsDateStatus" },
            { header: "Earnings Date Source", key: "earningsDateSource" },

            { header: "Post Event D0 Date", key: "postEventD0Date" },
            { header: "Post Event D0 Price", key: "postEventD0Price" },

            { header: "Price D0", key: "priceD0" },
            { header: "Return D0 from D0 %", key: "returnD0FromD0Pct" },
            { header: "Price D+1", key: "priceDPlus1" },
            { header: "Return D+1 from D0 %", key: "returnDPlus1FromD0Pct" },
            { header: "Price D+2", key: "priceDPlus2" },
            { header: "Return D+2 from D0 %", key: "returnDPlus2FromD0Pct" },
            { header: "Price D+3", key: "priceDPlus3" },
            { header: "Return D+3 from D0 %", key: "returnDPlus3FromD0Pct" },
            { header: "Price D+4", key: "priceDPlus4" },
            { header: "Return D+4 from D0 %", key: "returnDPlus4FromD0Pct" },
            { header: "Price D+5", key: "priceDPlus5" },
            { header: "Return D+5 from D0 %", key: "returnDPlus5FromD0Pct" },
            { header: "Price D+7", key: "priceDPlus7" },
            { header: "Return D+7 from D0 %", key: "returnDPlus7FromD0Pct" },
            { header: "Price D+10", key: "priceDPlus10" },
            { header: "Return D+10 from D0 %", key: "returnDPlus10FromD0Pct" },
            { header: "Price D+15", key: "priceDPlus15" },
            { header: "Return D+15 from D0 %", key: "returnDPlus15FromD0Pct" },
            { header: "Price D+20", key: "priceDPlus20" },
            { header: "Return D+20 from D0 %", key: "returnDPlus20FromD0Pct" },

            { header: "Post Event High Price", key: "postEventHighPrice" },
            { header: "Post Event High Date", key: "postEventHighDate" },
            {
                header: "Post Event High Day Offset",
                key: "postEventHighDayOffset",
            },
            {
                header: "Post Event High Return from D0 %",
                key: "postEventHighReturnFromD0Pct",
            },
            { header: "Post Event Low Price", key: "postEventLowPrice" },
            { header: "Post Event Low Date", key: "postEventLowDate" },
            {
                header: "Post Event Low Day Offset",
                key: "postEventLowDayOffset",
            },
            {
                header: "Post Event Low Return from D0 %",
                key: "postEventLowReturnFromD0Pct",
            },

            { header: "Price Data Source", key: "priceDataSource" },
            { header: "Price Fetched At", key: "priceFetchedAt" },
            { header: "Price Data Status", key: "priceDataStatus" },
            { header: "Price Data Quality Flag", key: "priceDataQualityFlag" },
            { header: "Notes", key: "notes" },
        ],
    },

    prePostCombined: {
        name: "Pre_Post_Combined",
        title: "Pre/Post Combined",
        description:
            "Node-only preview sheet. Joins normalizedScore, Sector/Industry and raw Pre/Post Earnings return curves. No trading signals.",
        headerRow: 4,
        firstDataRow: 5,
        columns: [
            { header: "Analysis ID", key: "analysisId" },
            { header: "Screening ID", key: "screeningId" },
            { header: "Ticker", key: "ticker" },
            { header: "Company", key: "company" },
            { header: "Sector", key: "sector" },
            { header: "Industry", key: "industry" },
            { header: "Screening Date", key: "screeningDate" },
            { header: "Research Period", key: "researchPeriod" },
            { header: "Resolved Earnings Date", key: "resolvedEarningsDate" },
            { header: "Earnings Time", key: "earningsTime" },
            { header: "Normalized Score", key: "normalizedScore" },

            {
                header: "Return D-20 from D-20 %",
                key: "returnDMinus20FromD20Pct",
            },
            {
                header: "Return D-15 from D-20 %",
                key: "returnDMinus15FromD20Pct",
            },
            {
                header: "Return D-10 from D-20 %",
                key: "returnDMinus10FromD20Pct",
            },
            {
                header: "Return D-7 from D-20 %",
                key: "returnDMinus7FromD20Pct",
            },
            {
                header: "Return D-5 from D-20 %",
                key: "returnDMinus5FromD20Pct",
            },
            {
                header: "Return D-4 from D-20 %",
                key: "returnDMinus4FromD20Pct",
            },
            {
                header: "Return D-3 from D-20 %",
                key: "returnDMinus3FromD20Pct",
            },
            {
                header: "Return D-2 from D-20 %",
                key: "returnDMinus2FromD20Pct",
            },
            {
                header: "Return D-1 from D-20 %",
                key: "returnDMinus1FromD20Pct",
            },
            { header: "Return D0 from D-20 %", key: "returnD0FromD20Pct" },
            {
                header: "Pre High Return from D-20 %",
                key: "preEventHighReturnFromD20Pct",
            },
            { header: "Pre High Day Offset", key: "preEventHighDayOffset" },
            {
                header: "Pre Low Return from D-20 %",
                key: "preEventLowReturnFromD20Pct",
            },
            { header: "Pre Low Day Offset", key: "preEventLowDayOffset" },
            { header: "Pre Price Data Status", key: "prePriceDataStatus" },
            {
                header: "Pre Price Data Quality Flag",
                key: "prePriceDataQualityFlag",
            },

            { header: "Return D0 from D0 %", key: "returnD0FromD0Pct" },
            { header: "Return D+1 from D0 %", key: "returnDPlus1FromD0Pct" },
            { header: "Return D+2 from D0 %", key: "returnDPlus2FromD0Pct" },
            { header: "Return D+3 from D0 %", key: "returnDPlus3FromD0Pct" },
            { header: "Return D+4 from D0 %", key: "returnDPlus4FromD0Pct" },
            { header: "Return D+5 from D0 %", key: "returnDPlus5FromD0Pct" },
            { header: "Return D+7 from D0 %", key: "returnDPlus7FromD0Pct" },
            { header: "Return D+10 from D0 %", key: "returnDPlus10FromD0Pct" },
            { header: "Return D+15 from D0 %", key: "returnDPlus15FromD0Pct" },
            { header: "Return D+20 from D0 %", key: "returnDPlus20FromD0Pct" },
            {
                header: "Post High Return from D0 %",
                key: "postEventHighReturnFromD0Pct",
            },
            { header: "Post High Day Offset", key: "postEventHighDayOffset" },
            {
                header: "Post Low Return from D0 %",
                key: "postEventLowReturnFromD0Pct",
            },
            { header: "Post Low Day Offset", key: "postEventLowDayOffset" },
            { header: "Post Price Data Status", key: "postPriceDataStatus" },
            {
                header: "Post Price Data Quality Flag",
                key: "postPriceDataQualityFlag",
            },
        ],
    },
};

async function readDataArray(filePath) {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
        throw new Error(`${filePath} enthält kein data-Array.`);
    }

    return parsed.data;
}

function toExcelValue(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    if (Array.isArray(value) || typeof value === "object") {
        return JSON.stringify(value);
    }

    return value;
}

function styleTitle(sheet, title, description) {
    sheet.getCell("A1").value = title;
    sheet.getCell("A1").font = {
        bold: true,
        size: 14,
    };

    sheet.getCell("A2").value = description;
    sheet.getCell("A2").font = {
        italic: true,
        color: { argb: "FF666666" },
    };
}

function styleHeaderRow(row) {
    row.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
    };

    row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" },
    };

    row.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
    };

    row.height = 34;

    row.eachCell((cell) => {
        cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
        };
    });
}

function styleGroupRow(row) {
    row.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
    };

    row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF595959" },
    };

    row.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
    };

    row.height = 24;

    row.eachCell((cell) => {
        cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
        };
    });
}

function applyColumnWidths(sheet, columns) {
    columns.forEach((columnConfig, index) => {
        const column = sheet.getColumn(index + 1);
        const header = columnConfig.header;

        if (
            header.includes("Company") ||
            header.includes("Filter Reason") ||
            header.includes("Direction") ||
            header.includes("Readiness")
        ) {
            column.width = 28;
        } else if (
            header.includes("Date") ||
            header.includes("Update") ||
            header.includes("fetchedAt")
        ) {
            column.width = 22;
        } else if (header.includes("Score")) {
            column.width = 18;
        } else {
            column.width = 16;
        }
    });
}

function writeHeader(sheet, sheetConfig) {
    const headerRow = sheet.getRow(sheetConfig.headerRow);

    sheetConfig.columns.forEach((columnConfig, index) => {
        headerRow.getCell(index + 1).value = columnConfig.header;
    });

    styleHeaderRow(headerRow);
}

function writeGroups(sheet, sheetConfig) {
    if (!sheetConfig.groupRow || !sheetConfig.groups) {
        return;
    }

    const groupRow = sheet.getRow(sheetConfig.groupRow);

    for (const group of sheetConfig.groups) {
        groupRow.getCell(group.from).value = group.label;

        if (group.from !== group.to) {
            sheet.mergeCells(
                sheetConfig.groupRow,
                group.from,
                sheetConfig.groupRow,
                group.to,
            );
        }
    }

    styleGroupRow(groupRow);
}

function writeRows(sheet, sheetConfig, rows) {
    rows.forEach((sourceRow, rowIndex) => {
        const excelRowNumber = sheetConfig.firstDataRow + rowIndex;
        const excelRow = sheet.getRow(excelRowNumber);

        sheetConfig.columns.forEach((columnConfig, colIndex) => {
            const value = sourceRow[columnConfig.key];
            excelRow.getCell(colIndex + 1).value = toExcelValue(value);
        });

        excelRow.commit();
    });
}

function addAutoFilter(sheet, sheetConfig) {
    const lastColumn = sheetConfig.columns.length;
    const lastRow = Math.max(
        sheetConfig.firstDataRow,
        sheetConfig.firstDataRow + sheet.actualRowCount,
    );

    sheet.autoFilter = {
        from: {
            row: sheetConfig.headerRow,
            column: 1,
        },
        to: {
            row: sheetConfig.headerRow,
            column: lastColumn,
        },
    };
}

function createSheet(workbook, sheetConfig, rows) {
    const sheet = workbook.addWorksheet(sheetConfig.name);

    styleTitle(sheet, sheetConfig.title, sheetConfig.description);
    writeGroups(sheet, sheetConfig);
    writeHeader(sheet, sheetConfig);
    writeRows(sheet, sheetConfig, rows);
    applyColumnWidths(sheet, sheetConfig.columns);
    addAutoFilter(sheet, sheetConfig);

    sheet.views = [
        {
            state: "frozen",
            ySplit: sheetConfig.headerRow,
        },
    ];
}

async function writeResearchPeriodExcelCopy(workbook) {
    const researchPeriod = config.research.researchPeriod;
    const year = researchPeriod.split("_")[0];

    const excelControlFilePrefix = config.excel.controlFilePrefix ?? "research";

    const excelOutputDir = path.join("output", "excel", year);
    const excelOutputPath = path.join(
        excelOutputDir,
        `${excelControlFilePrefix}_${researchPeriod}.xlsx`,
    );

    await fs.mkdir(excelOutputDir, { recursive: true });
    await workbook.xlsx.writeFile(excelOutputPath);

    console.log(`Excel-Kontrolldatei geschrieben: ${excelOutputPath}`);
}

async function main() {
    const importRawScreeningRows = await readDataArray(
        INPUTS.importRawScreening,
    );
    const screeningRows = await readDataArray(INPUTS.screening);
    const candidateScoreRows = await readDataArray(INPUTS.candidateScore);

    const preEventBehaviorRows = await readDataArray(INPUTS.preEventBehavior);
    const postEventBehaviorRows = await readDataArray(INPUTS.postEventBehavior);
    const prePostCombinedRows = await readDataArray(INPUTS.prePostCombined);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "small-cap-trading-app";
    workbook.created = new Date();

    createSheet(workbook, SHEETS.importRawScreening, importRawScreeningRows);
    createSheet(workbook, SHEETS.screening, screeningRows);
    createSheet(workbook, SHEETS.candidateScore, candidateScoreRows);
    createSheet(workbook, SHEETS.preEventBehavior, preEventBehaviorRows);
    createSheet(workbook, SHEETS.postEventBehavior, postEventBehaviorRows);
    createSheet(workbook, SHEETS.prePostCombined, prePostCombinedRows);

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);
    console.log(`Workbook geschrieben: ${OUTPUT_EXCEL_PATH}`);
    await writeResearchPeriodExcelCopy(workbook);

    console.log(
        `Import_Raw_Screening Zeilen: ${importRawScreeningRows.length}`,
    );
    console.log(`Screening Zeilen: ${screeningRows.length}`);
    console.log(
        `Pre_Event_Candidate_Score Zeilen: ${candidateScoreRows.length}`,
    );
    console.log(`Pre_Event_Behavior Zeilen: ${preEventBehaviorRows.length}`);
    console.log(`Post_Event_Behavior Zeilen: ${postEventBehaviorRows.length}`);
    console.log(`Pre_Post_Combined Zeilen: ${prePostCombinedRows.length}`);
}

main().catch((error) => {
    console.error("Fehler beim Schreiben des Workbooks:");
    console.error(error);
    process.exit(1);
});
