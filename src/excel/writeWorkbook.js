/**
 * writeWorkbook.js
 *
 * Zweck:
 * - erzeugt eine neue Node-only Excel-Datei
 * - schreibt Import_Raw_Screening aus output/import_raw_screening.json
 * - schreibt Screening aus output/screening.json
 * - schreibt Pre_Event_Candidate_Score aus output/pre_event_candidate_score.json
 *
 * Wichtig:
 * - keine alte Excel-Vorlage
 * - keine Excel-Formeln
 * - keine Business-Logik in Excel
 */

import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import { config } from "../config.js";

const OUTPUT_EXCEL_PATH = config.excel.outputPath;

const INPUTS = {
    importRawScreening: "output/import_raw_screening.json",
    screening: "output/screening.json",
    candidateScore: "output/pre_event_candidate_score.json",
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
            { header: "earningsDate", key: "earningsDate" },
            { header: "marketCap", key: "marketCap" },
            { header: "price", key: "price" },
            { header: "averageVolume", key: "averageVolume" },
            { header: "revenueGrowthYoY", key: "revenueGrowthYoY" },
            { header: "avgDailyDollarVolume", key: "avgDailyDollarVolume" },
            { header: "dataSource", key: "dataSource" },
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
            { header: "Data Source", key: "dataSource" },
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
            { label: "IDENTITY", from: 1, to: 4 },
            { label: "EVENT_READINESS", from: 5, to: 7 },
            { label: "TRADABILITY_RAW", from: 8, to: 10 },
            { label: "GROWTH_RAW", from: 11, to: 11 },
            { label: "FINANCIAL_RAW", from: 12, to: 21 },
            { label: "BINARY_SIGNALS", from: 22, to: 30 },
            { label: "RISK_CONTEXT_FLAGS", from: 31, to: 34 },
            { label: "PRE_EVENT_SCORE", from: 35, to: 36 },
            { label: "RESULT", from: 37, to: 39 },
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

async function main() {
    const importRawScreeningRows = await readDataArray(
        INPUTS.importRawScreening,
    );
    const screeningRows = await readDataArray(INPUTS.screening);
    const candidateScoreRows = await readDataArray(INPUTS.candidateScore);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "small-cap-trading-app";
    workbook.created = new Date();

    createSheet(workbook, SHEETS.importRawScreening, importRawScreeningRows);
    createSheet(workbook, SHEETS.screening, screeningRows);
    createSheet(workbook, SHEETS.candidateScore, candidateScoreRows);

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Workbook geschrieben: ${OUTPUT_EXCEL_PATH}`);
    console.log(
        `Import_Raw_Screening Zeilen: ${importRawScreeningRows.length}`,
    );
    console.log(`Screening Zeilen: ${screeningRows.length}`);
    console.log(
        `Pre_Event_Candidate_Score Zeilen: ${candidateScoreRows.length}`,
    );
}

main().catch((error) => {
    console.error("Fehler beim Schreiben des Workbooks:");
    console.error(error);
    process.exit(1);
});
