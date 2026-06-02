import ExcelJS from "exceljs";
import { config } from "../config.js";

const OUTPUT_EXCEL_PATH = config.excel.templatePath;

const sheets = {
    importRawScreening: {
        name: "Import_Raw_Screening",
        headerRow: 4,
        headers: [
            "screeningId",
            "ticker",
            "company",
            "earningsDate",
            "marketCap",
            "price",
            "averageVolume",
            "revenueGrowthYoY",
            "avgDailyDollarVolume",
            "dataSource",
            "fetchedAt",
        ],
    },

    screening: {
        name: "Screening",
        headerRow: 4,
        headers: [
            "Screening ID",
            "Ticker",
            "Company",
            "Earnings Date",
            "Market Cap",
            "Price",
            "Average Volume",
            "Avg Daily Dollar Volume",
            "Revenue Growth YoY",
            "Price Floor Pass?",
            "Liquidity Pass?",
            "Market Cap Pass?",
            "Universe Pass?",
            "Filter Reason",
            "Coverage Quality Flag",
            "Data Source",
            "Last Update",
            "Analysis Readiness",
        ],
    },

    preEventCandidateScore: {
        name: "Pre_Event_Candidate_Score",
        groupRow: 8,
        headerRow: 9,
        headers: [
            "Analysis ID",
            "Screening ID",
            "Ticker",
            "Company",
            "Earnings Date",
            "Analysis Readiness",
            "Filter Reason",
            "Market Cap",
            "Price",
            "Avg Daily Dollar Volume",
            "Revenue Growth YoY",
            "Cash & Eq",
            "Total Debt",
            "Net Cash",
            "Net Cash Ratio",
            "Revenue Base",
            "Free Cash Flow TTM",
            "Operating Income",
            "Operating Margin",
            "Gross Margin",
            "Cash Burn Proxy",
            "Growth Signal (0/1)",
            "Net Cash Positive (0/1)",
            "Net Cash Ratio Signal (0/1)",
            "FCF Signal (0/1)",
            "Operating Income/Margin Signal (0/1)",
            "Gross Margin Signal (0/1)",
            "Cash Burn Signal (0/1)",
            "Liquidity Signal (0/1)",
            "Price Floor Signal (0/1)",
            "Dilution Risk Flag",
            "Funding Risk Flag",
            "Valuation Context Flag",
            "Balance Sheet Risk Flag",
            "Raw Binary Score",
            "Pre_Event_Candidate_Score (0-10)",
            "Score Zone",
            "Direction Hypothesis",
            "Next Stage Eligible",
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

function styleHeaderRow(row) {
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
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
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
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
}

function applyColumnWidths(sheet, headers) {
    headers.forEach((header, index) => {
        const column = sheet.getColumn(index + 1);

        if (
            header.includes("Company") ||
            header.includes("Filter Reason") ||
            header.includes("Direction")
        ) {
            column.width = 28;
        } else if (
            header.includes("Date") ||
            header.includes("Update") ||
            header.includes("Readiness")
        ) {
            column.width = 20;
        } else {
            column.width = 16;
        }
    });
}

function createSimpleSheet(workbook, sheetConfig) {
    const sheet = workbook.addWorksheet(sheetConfig.name);

    sheet.getCell("A1").value = sheetConfig.name;
    sheet.getCell("A1").font = { bold: true, size: 14 };

    const headerRow = sheet.getRow(sheetConfig.headerRow);
    sheetConfig.headers.forEach((header, index) => {
        headerRow.getCell(index + 1).value = header;
    });

    styleHeaderRow(headerRow);
    applyColumnWidths(sheet, sheetConfig.headers);

    sheet.views = [{ state: "frozen", ySplit: sheetConfig.headerRow }];

    return sheet;
}

function createCandidateScoreSheet(workbook, sheetConfig) {
    const sheet = workbook.addWorksheet(sheetConfig.name);

    sheet.getCell("A1").value = "Pre-Event Candidate Score";
    sheet.getCell("A1").font = { bold: true, size: 14 };

    sheet.getCell("A2").value =
        "Node-only output sheet. No Excel business logic or formulas.";

    const groupRow = sheet.getRow(sheetConfig.groupRow);

    for (const group of sheetConfig.groups) {
        const startCell = groupRow.getCell(group.from);
        startCell.value = group.label;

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

    const headerRow = sheet.getRow(sheetConfig.headerRow);
    sheetConfig.headers.forEach((header, index) => {
        headerRow.getCell(index + 1).value = header;
    });

    styleHeaderRow(headerRow);
    applyColumnWidths(sheet, sheetConfig.headers);

    sheet.views = [{ state: "frozen", ySplit: sheetConfig.headerRow }];

    return sheet;
}

async function main() {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "small-cap-trading-app";
    workbook.created = new Date();

    createSimpleSheet(workbook, sheets.importRawScreening);
    createSimpleSheet(workbook, sheets.screening);
    createCandidateScoreSheet(workbook, sheets.preEventCandidateScore);

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Node-only Excel Template erzeugt: ${OUTPUT_EXCEL_PATH}`);
}

main().catch((error) => {
    console.error("Fehler beim Erzeugen der Excel-Vorlage:");
    console.error(error);
    process.exit(1);
});
