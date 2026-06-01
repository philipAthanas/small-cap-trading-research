import ExcelJS from "exceljs";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs/promises";
import { config } from "../../config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function readScreeningRowsFromJson() {
    const fileContent = await fs.readFile(inputJsonPath, "utf8");
    const parsedData = JSON.parse(fileContent);

    const rows = Array.isArray(parsedData) ? parsedData : parsedData.data;

    if (!Array.isArray(rows)) {
        throw new Error(
            "Keine Datensatz-Liste in der Screening-JSON gefunden. Erwartet wurde entweder ein Array oder ein Objekt mit data-Array.",
        );
    }

    return rows;
}

const templatePath = path.resolve(
    __dirname,
    "../../excel/small_cap_v14_statuslogik_i24.xlsx",
);

const outputPath = path.resolve(
    __dirname,
    "../../output/small_cap_p4_i28_test.xlsx",
);

const inputJsonPath = path.resolve(
    __dirname,
    "../../output/import_raw_screening.json",
);

const TARGET_SHEET_NAME = "Import_Raw_Screening";

// Struktur der aktuellen Import_Raw_Screening-Vorlage.
// Wichtig: Das Raw-Sheet enthält noch KEIN analysisReadiness.
// Analysis_Readiness wird später in Screening abgeleitet.
const columns = [
    { header: "screeningId", key: "screeningId" },
    { header: "ticker", key: "ticker" },
    { header: "company", key: "company" },
    { header: "earningsDate", key: "earningsDate" },
    { header: "marketCap", key: "marketCap" },
    { header: "price", key: "price" },
    { header: "averageVolume", key: "averageVolume" },
    { header: "revenueGrowthYoY", key: "revenueGrowthYoY" },
    { header: "avgDailyDollarVolume", key: "avgDailyDollarVolume" },
    { header: "priceFloorPass", key: "priceFloorPass" },
    { header: "liquidityPass", key: "liquidityPass" },
    { header: "universePass", key: "universePass" },
    { header: "filterReason", key: "filterReason" },
    { header: "dataSource", key: "dataSource" },
    { header: "fetchedAt", key: "fetchedAt" },
    { header: "coverageQualityFlag", key: "coverageQualityFlag" },
];

// POC-Testdaten für I27.
// Ziel: kontrolliert ab Zeile 5 in Import_Raw_Screening schreiben.
const testRows = [
    {
        screeningId: "TALK_2026-05-15_TEST",
        ticker: "TALK",
        company: "Talkspace, Inc.",
        earningsDate: null,
        marketCap: 869390218,
        price: 5.19,
        averageVolume: 4122350,
        revenueGrowthYoY: 0.0609,
        avgDailyDollarVolume: 21394996.5,
        priceFloorPass: true,
        liquidityPass: true,
        universePass: true,
        filterReason: null,
        dataSource: "POC_TEST",
        fetchedAt: new Date().toISOString(),
        coverageQualityFlag: "MISSING_EARNINGS_DATE",
    },
    {
        screeningId: "EVGO_2026-05-15_TEST",
        ticker: "EVGO",
        company: "EVgo, Inc.",
        earningsDate: null,
        marketCap: 1050000000,
        price: 3.42,
        averageVolume: 7500000,
        revenueGrowthYoY: 0.22,
        avgDailyDollarVolume: 25650000,
        priceFloorPass: true,
        liquidityPass: true,
        universePass: true,
        filterReason: null,
        dataSource: "POC_TEST",
        fetchedAt: new Date().toISOString(),
        coverageQualityFlag: "MISSING_EARNINGS_DATE",
    },
    {
        screeningId: "TEST_FAIL_2026-05-15_TEST",
        ticker: "TEST",
        company: "Test Company Below Market Cap",
        earningsDate: null,
        marketCap: 120000000,
        price: 1.85,
        averageVolume: 1000000,
        revenueGrowthYoY: 0.18,
        avgDailyDollarVolume: 1850000,
        priceFloorPass: false,
        liquidityPass: false,
        universePass: false,
        filterReason:
            "market_cap_below_min,price_below_min,liquidity_below_min",
        dataSource: "POC_TEST",
        fetchedAt: new Date().toISOString(),
        coverageQualityFlag: "LOW_COVERAGE",
    },
];

const HEADER_ROW_NUMBER = 4;
const FIRST_DATA_ROW_NUMBER = 5;

function validateHeader(sheet) {
    columns.forEach((column, index) => {
        const cellValue = sheet
            .getRow(HEADER_ROW_NUMBER)
            .getCell(index + 1).value;

        if (cellValue !== column.header) {
            throw new Error(
                `Header-Abweichung in Spalte ${index + 1}: erwartet "${
                    column.header
                }", gefunden "${cellValue}"`,
            );
        }
    });
}

function clearDataRows(sheet) {
    const maxRowsToClear = sheet.rowCount;

    for (
        let rowNumber = FIRST_DATA_ROW_NUMBER;
        rowNumber <= maxRowsToClear;
        rowNumber += 1
    ) {
        const excelRow = sheet.getRow(rowNumber);

        for (
            let columnNumber = 1;
            columnNumber <= columns.length;
            columnNumber += 1
        ) {
            excelRow.getCell(columnNumber).value = null;
        }

        excelRow.commit();
    }
}

function writeDataRows(sheet, rows) {
    rows.forEach((row, rowIndex) => {
        const excelRow = sheet.getRow(FIRST_DATA_ROW_NUMBER + rowIndex);

        columns.forEach((column, columnIndex) => {
            const value = row[column.key];

            excelRow.getCell(columnIndex + 1).value =
                value === "" || value === undefined || value === null
                    ? null
                    : value;
        });

        excelRow.commit();
    });
}

async function writeImportRawScreeningSheet() {
    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(templatePath);

    const sheet = workbook.getWorksheet(TARGET_SHEET_NAME);

    if (!sheet) {
        throw new Error(`Sheet nicht gefunden: ${TARGET_SHEET_NAME}`);
    }

    console.log(`Sheet gefunden: ${TARGET_SHEET_NAME}`);
    console.log(`Zeilen vor Update: ${sheet.rowCount}`);

    validateHeader(sheet);
    console.log("Header-Struktur geprüft: OK");

    clearDataRows(sheet);
    console.log(`Zeilen nach Leeren: ${sheet.rowCount}`);

    const screeningRows = await readScreeningRowsFromJson();

    console.log(`JSON-Datensätze geladen: ${screeningRows.length}`);

    writeDataRows(sheet, screeningRows);
    console.log(`Datenzeilen geschrieben: ${screeningRows.length}`);

    await workbook.xlsx.writeFile(outputPath);

    console.log(`Arbeitskopie gespeichert: ${outputPath}`);
}

writeImportRawScreeningSheet().catch((error) => {
    console.error("Fehler beim Schreiben der Excel-Datei:");
    console.error(error);
});
