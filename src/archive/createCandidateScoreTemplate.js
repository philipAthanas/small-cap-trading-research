import ExcelJS from "exceljs";

const OUTPUT_EXCEL_PATH = "excel/small_cap_v27_node_only_template.xlsx";

const SHEETS = [
    "README",
    "Import_Raw_Screening",
    "Screening",
    "Pre_Event_Candidate_Score",
    "Hist_Pre_Event_Prices",
    "Hist_Post_Event_Profile",
    "Trade_Candidates",
    "Trades",
    "Statistik",
];

const candidateScoreHeaders = [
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
];

const candidateScoreGroups = [
    ...Array(11).fill("SCREENING_CONTEXT"),
    ...Array(10).fill("FINANCIAL_RAW"),
    ...Array(9).fill("BINARY_SIGNALS"),
    ...Array(4).fill("RISK_CONTEXT_FLAGS"),
    ...Array(5).fill("SCORE_RESULT"),
];

function styleHeaderRow(row) {
    row.eachCell((cell) => {
        cell.font = {
            bold: true,
            color: { argb: "FFFFFFFF" },
        };
        cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF1F4E78" },
        };
        cell.alignment = {
            vertical: "middle",
            horizontal: "center",
            wrapText: true,
        };
        cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
        };
    });
}

function styleGroupRow(row) {
    row.eachCell((cell) => {
        cell.font = {
            bold: true,
            color: { argb: "FFFFFFFF" },
        };
        cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF666666" },
        };
        cell.alignment = {
            vertical: "middle",
            horizontal: "center",
            wrapText: true,
        };
    });
}

function setupCandidateScoreSheet(worksheet) {
    worksheet.getCell("A1").value = "MODEL TYPE";
    worksheet.getCell("B1").value =
        "Binary Piotroski-/Mohanram-inspired Small-Cap Earnings Research Score";

    worksheet.getRow(8).values = [null, ...candidateScoreGroups];
    worksheet.getRow(9).values = [null, ...candidateScoreHeaders];

    styleGroupRow(worksheet.getRow(8));
    styleHeaderRow(worksheet.getRow(9));

    worksheet.views = [
        {
            state: "frozen",
            ySplit: 9,
            xSplit: 2,
        },
    ];

    worksheet.columns = candidateScoreHeaders.map((header) => {
        if (
            [
                "Analysis ID",
                "Screening ID",
                "Company",
                "Filter Reason",
            ].includes(header)
        ) {
            return { width: 28 };
        }

        if (header.includes("Signal") || header.includes("Flag")) {
            return { width: 18 };
        }

        return { width: 16 };
    });

    worksheet.getColumn(1).width = 30;

    // Keine Formeln. Datenbereich bleibt leer.
    for (let rowNumber = 10; rowNumber <= 500; rowNumber += 1) {
        const row = worksheet.getRow(rowNumber);
        row.height = 18;
        row.commit();
    }
}

async function main() {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "small-cap-trading-app";
    workbook.created = new Date();
    workbook.modified = new Date();

    for (const sheetName of SHEETS) {
        const worksheet = workbook.addWorksheet(sheetName);

        if (sheetName === "Pre_Event_Candidate_Score") {
            setupCandidateScoreSheet(worksheet);
        }

        if (sheetName === "README") {
            worksheet.getCell("A1").value = "Small-Cap Earnings Research";
            worksheet.getCell("A2").value =
                "Node-generated workbook template. Excel is used for review, control and documentation.";
            worksheet.getColumn(1).width = 90;
        }
    }

    await workbook.xlsx.writeFile(OUTPUT_EXCEL_PATH);

    console.log(`Template erzeugt: ${OUTPUT_EXCEL_PATH}`);
}

main().catch((error) => {
    console.error("Fehler beim Erzeugen des Candidate Score Templates:");
    console.error(error);
    process.exit(1);
});
