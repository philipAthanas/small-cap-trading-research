import ExcelJS from "exceljs";
import fs from "node:fs/promises";

const INPUT_JSON_PATH = "output/pre_event_candidate_score_test.json";
const INPUT_EXCEL_PATH = "excel/small_cap_v25_with_import_raw_financials.xlsx";
const OUTPUT_EXCEL_PATH = "output/small_cap_v25_candidate_score_written.xlsx";

const TARGET_SHEET_NAME = "Pre_Event_Candidate_Score";

const HEADER_ROW_NUMBER = 9;
const FIRST_DATA_ROW_NUMBER = 10;

const columnMappings = [
    // SCREENING_CONTEXT
    ["Analysis ID", "analysisId"],
    ["Screening ID", "screeningId"],
    ["Ticker", "ticker"],
    ["Company", "company"],
    ["Earnings Date", "earningsDate"],
    ["Analysis Readiness", "analysisReadiness"],
    ["Filter Reason", "filterReason"],
    ["Market Cap", "marketCap"],
    ["Price", "price"],
    ["Avg Daily Dollar Volume", "avgDailyDollarVolume"],
    ["Revenue Growth YoY", "revenueGrowthYoY"],

    // FINANCIAL_RAW
    ["Cash & Eq", "cashAndEquivalents"],
    ["Total Debt", "totalDebt"],
    ["Net Cash", "netCash"],
    ["Net Cash Ratio", "netCashRatio"],
    ["Revenue Base", "revenueTtm"],
    ["Free Cash Flow TTM", "freeCashFlowTtm"],
    ["Operating Income", "operatingIncomeTtm"],
    ["Operating Margin", "operatingMarginTtm"],
    ["Gross Margin", "grossMarginTtm"],
    ["Cash Burn Proxy", "cashBurnProxy"],

    // BINARY_SIGNALS
    ["Growth Signal (0/1)", "growthSignal"],
    ["Net Cash Positive (0/1)", "netCashSignal"],
    ["Net Cash Ratio Signal (0/1)", "netCashRatioSignal"],
    ["FCF Signal (0/1)", "cashFlowQualitySignal"],
    ["Operating Income/Margin Signal (0/1)", "operatingDisciplineSignal"],
    ["Gross Margin Signal (0/1)", "grossMarginSignal"],
    ["Cash Burn Signal (0/1)", "cashRunwaySignal"],
    ["Liquidity Signal (0/1)", "liquiditySignal"],
    ["Price Floor Signal (0/1)", "priceFloorSignal"],

    // SCORE
    ["Raw Binary Score", "rawSignalScore"],
    ["Pre_Event_Candidate_Score (0-10)", "normalizedScore"],
    ["Score Zone", "scoreZone"],
];

function findHeaderMap(worksheet, headerRowNumber = HEADER_ROW_NUMBER) {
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

function buildAnalysisId(candidate) {
    return candidate.screeningId ? `ANALYSIS_${candidate.screeningId}` : null;
}

function prepareCandidateForExcel(candidate) {
    return {
        ...candidate,
        analysisId: buildAnalysisId(candidate),
    };
}

async function readCandidateScoreJson() {
    const fileContent = await fs.readFile(INPUT_JSON_PATH, "utf8");
    const candidateScoreJson = JSON.parse(fileContent);

    if (!Array.isArray(candidateScoreJson.data)) {
        throw new Error(
            "pre_event_candidate_score_test.json enthält kein data-Array.",
        );
    }

    return candidateScoreJson;
}

function clearExistingDataRows(worksheet, startRowNumber) {
    const lastRowNumber = worksheet.actualRowCount;

    for (
        let rowNumber = startRowNumber;
        rowNumber <= lastRowNumber;
        rowNumber += 1
    ) {
        const row = worksheet.getRow(rowNumber);

        row.eachCell({ includeEmpty: true }, (cell) => {
            cell.value = null;
        });

        row.commit();
    }
}

function copyRowStyle(sourceRow, targetRow) {
    sourceRow.eachCell({ includeEmpty: true }, (sourceCell, colNumber) => {
        const targetCell = targetRow.getCell(colNumber);

        targetCell.style = { ...sourceCell.style };

        if (sourceCell.numFmt) {
            targetCell.numFmt = sourceCell.numFmt;
        }

        if (sourceCell.alignment) {
            targetCell.alignment = { ...sourceCell.alignment };
        }

        if (sourceCell.border) {
            targetCell.border = { ...sourceCell.border };
        }

        if (sourceCell.fill) {
            targetCell.fill = { ...sourceCell.fill };
        }

        if (sourceCell.font) {
            targetCell.font = { ...sourceCell.font };
        }
    });
}

async function main() {
    const candidateScoreJson = await readCandidateScoreJson();

    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(INPUT_EXCEL_PATH);

    const worksheet = workbook.getWorksheet(TARGET_SHEET_NAME);

    if (!worksheet) {
        throw new Error(`Worksheet nicht gefunden: ${TARGET_SHEET_NAME}`);
    }

    const headerMap = findHeaderMap(worksheet);

    const foundHeaders = Object.keys(headerMap);

    if (foundHeaders.length === 0) {
        throw new Error(`Keine Header in Zeile ${HEADER_ROW_NUMBER} gefunden.`);
    }

    clearExistingDataRows(worksheet, FIRST_DATA_ROW_NUMBER);

    const templateRow = worksheet.getRow(FIRST_DATA_ROW_NUMBER);

    let currentRowNumber = FIRST_DATA_ROW_NUMBER;

    for (const candidate of candidateScoreJson.data) {
        const preparedCandidate = prepareCandidateForExcel(candidate);
        const targetRow = worksheet.getRow(currentRowNumber);

        copyRowStyle(templateRow, targetRow);

        for (const [headerName, fieldName] of columnMappings) {
            writeValueByHeader(
                targetRow,
                headerMap,
                headerName,
                preparedCandidate[fieldName],
            );
        }

        targetRow.commit();
        currentRowNumber += 1;
    }

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Candidate Score Sheet geschrieben: ${OUTPUT_EXCEL_PATH}`);
    console.log("Geschriebene Zeilen:", candidateScoreJson.data.length);
}

main().catch((error) => {
    console.error("Fehler beim Schreiben des Candidate Score Sheets:");
    console.error(error);
    process.exit(1);
});
