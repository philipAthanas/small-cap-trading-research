import "dotenv/config";
import ExcelJS from "exceljs";

import { fetchFinancialRawData } from "../analysis/preEventCandidateScore/fetchFinancialRawData.js";

const INPUT_EXCEL_PATH = "excel/import_raw_financials_exceljs_template.xlsx";
const OUTPUT_EXCEL_PATH = "output/import_raw_financials_test_written.xlsx";
const TARGET_SHEET_NAME = "Import_Raw_Financials";

const TEST_INPUTS = [
    {
        screeningId: "ONDS_PENDING_2026-05-18T00-00-00Z",
        ticker: "ONDS",
        screeningTimestamp: "2026-05-18T00:00:00Z",
    },
    {
        screeningId: "BKSY_PENDING_2026-05-18T00-00-00Z",
        ticker: "BKSY",
        screeningTimestamp: "2026-05-18T00:00:00Z",
    },
];

function findHeaderMap(worksheet, headerRowNumber = 2) {
    const headerMap = {};

    const headerRow = worksheet.getRow(headerRowNumber);

    headerRow.eachCell((cell, colNumber) => {
        if (cell.value) {
            headerMap[String(cell.value).trim()] = colNumber;
        }
    });

    return headerMap;
}

function writeValueByHeader(row, headerMap, headerName, value) {
    const colNumber = headerMap[headerName];

    if (!colNumber) {
        throw new Error(`Spalte nicht gefunden: ${headerName}`);
    }

    row.getCell(colNumber).value = value ?? null;
}

async function main() {
    const apiKey = process.env.FMP_API_KEY;

    if (!apiKey) {
        throw new Error("FMP_API_KEY fehlt in .env");
    }

    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(INPUT_EXCEL_PATH);

    const worksheet = workbook.getWorksheet(TARGET_SHEET_NAME);

    if (!worksheet) {
        throw new Error(`Worksheet nicht gefunden: ${TARGET_SHEET_NAME}`);
    }

    const headerMap = findHeaderMap(worksheet, 2);

    let currentRowNumber = 4;

    for (const input of TEST_INPUTS) {
        console.log(`Lade Financial Raw Data für ${input.ticker} ...`);

        const financialRawData = await fetchFinancialRawData({
            ticker: input.ticker,
            apiKey,
            screeningDate: input.screeningTimestamp,
        });

        const targetRow = worksheet.getRow(currentRowNumber);

        writeValueByHeader(
            targetRow,
            headerMap,
            "Screening ID",
            input.screeningId,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Ticker",
            financialRawData.ticker,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Screening Timestamp",
            input.screeningTimestamp,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Cash & Eq",
            financialRawData.cashAndEquivalents,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Net Cash",
            financialRawData.netCash,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Net Cash Ratio",
            financialRawData.netCashRatio,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Total Debt",
            financialRawData.totalDebt,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Revenue Base TTM",
            financialRawData.revenueTtm,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Free Cash Flow TTM",
            financialRawData.freeCashFlowTtm,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Operating Income TTM",
            financialRawData.operatingIncomeTtm,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Operating Margin TTM",
            financialRawData.operatingMarginTtm,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Gross Margin TTM",
            financialRawData.grossMarginTtm,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Cash Burn Proxy",
            financialRawData.cashBurnProxy,
        );

        // writeValueByHeader(
        //     targetRow,
        //     headerMap,
        //     "Node Net Cash",
        //     financialRawData.netCash,
        // );

        // writeValueByHeader(
        //     targetRow,
        //     headerMap,
        //     "Node Net Cash / Revenue TTM",
        //     financialRawData.netCashRatio,
        // );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Revenue Quarter",
            financialRawData.revenueQuarter,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Free Cash Flow Quarter",
            financialRawData.freeCashFlowQuarter,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Operating Income Quarter",
            financialRawData.operatingIncomeQuarter,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Period End Date",
            financialRawData.financialPeriodEndDate,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Period",
            financialRawData.financialPeriod,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Fiscal Year",
            financialRawData.financialFiscalYear,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Accepted Date",
            financialRawData.financialAcceptedDate,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Data Frequency",
            financialRawData.financialDataFrequency,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial Data Known At Screening",
            financialRawData.financialDataKnownAtScreening,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial TTM Quarter Count",
            financialRawData.financialTtmQuarterCount,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Financial TTM Quarters",
            JSON.stringify(financialRawData.financialTtmQuarters),
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Data Source",
            financialRawData.dataSource,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Fetched At",
            financialRawData.fetchedAt,
        );

        writeValueByHeader(
            targetRow,
            headerMap,
            "Has Full TTM Data",
            financialRawData.rawAvailability.hasFullTtmData,
        );

        targetRow.commit();

        currentRowNumber += 1;
    }
    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Import_Raw_Financials geschrieben: ${OUTPUT_EXCEL_PATH}`);
}

main().catch((error) => {
    console.error("Fehler beim Schreiben von Import_Raw_Financials:");
    console.error(error);
    process.exit(1);
});
