/**
 * writeScreeningSheet.js
 *
 * Zweck:
 * - liest output/screening.json
 * - erzeugt eine neue Excel-Datei
 * - schreibt die fertige Screening-Statuslogik in das Blatt "Screening"
 * - keine Excel-Formeln, keine alte Vorlage
 */

import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import { config } from "../../config.js";

const INPUT_JSON_PATH = "output/screening.json";
const OUTPUT_EXCEL_PATH = config.excel.outputPath;

const TARGET_SHEET_NAME = "Screening";

const HEADER_ROW_NUMBER = 4;
const FIRST_DATA_ROW_NUMBER = 5;

const columnMappings = [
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
];

async function readJson(filePath) {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
        throw new Error("screening.json enthält kein data-Array.");
    }

    return parsed.data;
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

function applyColumnWidths(sheet) {
    columnMappings.forEach((mapping, index) => {
        const column = sheet.getColumn(index + 1);

        if (
            mapping.header.includes("Company") ||
            mapping.header.includes("Filter Reason") ||
            mapping.header.includes("Readiness")
        ) {
            column.width = 28;
        } else if (
            mapping.header.includes("Date") ||
            mapping.header.includes("Update")
        ) {
            column.width = 20;
        } else {
            column.width = 16;
        }
    });
}

function createScreeningSheet(workbook) {
    const sheet = workbook.addWorksheet(TARGET_SHEET_NAME);

    sheet.getCell("A1").value = "Screening";
    sheet.getCell("A1").font = {
        bold: true,
        size: 14,
    };

    sheet.getCell("A2").value =
        "Node-only output sheet. Screening logic is calculated in buildScreening.js.";

    const headerRow = sheet.getRow(HEADER_ROW_NUMBER);

    columnMappings.forEach((mapping, index) => {
        headerRow.getCell(index + 1).value = mapping.header;
    });

    styleHeaderRow(headerRow);
    applyColumnWidths(sheet);

    sheet.views = [
        {
            state: "frozen",
            ySplit: HEADER_ROW_NUMBER,
        },
    ];

    return sheet;
}

function writeRows(sheet, rows) {
    rows.forEach((sourceRow, index) => {
        const excelRowNumber = FIRST_DATA_ROW_NUMBER + index;
        const excelRow = sheet.getRow(excelRowNumber);

        columnMappings.forEach((mapping, colIndex) => {
            const value = sourceRow[mapping.key];

            excelRow.getCell(colIndex + 1).value =
                value === undefined || value === "" ? null : value;
        });

        excelRow.commit();
    });
}

async function main() {
    const screeningRows = await readJson(INPUT_JSON_PATH);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "small-cap-trading-app";
    workbook.created = new Date();

    const sheet = createScreeningSheet(workbook);
    writeRows(sheet, screeningRows);

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Screening Sheet geschrieben: ${OUTPUT_EXCEL_PATH}`);
    console.log(`Geschriebene Zeilen: ${screeningRows.length}`);
}

main().catch((error) => {
    console.error("Fehler beim Schreiben des Screening Sheets:");
    console.error(error);
    process.exit(1);
});
