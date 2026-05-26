import ExcelJS from "exceljs";

const OUTPUT_PATH = "excel/import_raw_financials_exceljs_template.xlsx";
/* const INPUT_EXCEL_PATH = "excel/import_raw_financials_exceljs_template.xlsx"; */
const SHEET_NAME = "Import_Raw_Financials";

const sections = [
    {
        label: "JOIN_KEYS",
        headers: ["Screening ID", "Ticker", "Screening Timestamp"],
    },
    {
        label: "TARGET_FINANCIAL_RAW_FOR_PRE_EVENT",
        headers: [
            "Cash & Eq",
            "Total Debt",
            "Revenue Base TTM",
            "Free Cash Flow TTM",
            "Operating Income TTM",
            "Operating Margin TTM",
            "Gross Margin TTM",
            "Cash Burn Proxy",
        ],
    },
    {
        label: "AUDIT_NODE_CALCULATIONS",
        headers: [
            "Node Net Cash",
            "Node Net Cash / Revenue TTM",
            "Revenue Quarter",
            "Free Cash Flow Quarter",
            "Operating Income Quarter",
        ],
    },
    {
        label: "FINANCIAL_METADATA",
        headers: [
            "Financial Period End Date",
            "Financial Period",
            "Financial Fiscal Year",
            "Financial Accepted Date",
            "Financial Data Frequency",
            "Financial Data Known At Screening",
            "Financial TTM Quarter Count",
        ],
    },
    {
        label: "TECHNICAL_METADATA",
        headers: [
            "Financial TTM Quarters",
            "Data Source",
            "Fetched At",
            "Has Full TTM Data",
        ],
    },
];

async function main() {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(SHEET_NAME);

    let col = 1;

    sections.forEach((section) => {
        const startCol = col;

        section.headers.forEach((header) => {
            worksheet.getCell(2, col).value = header;
            worksheet.getColumn(col).width = Math.max(header.length + 4, 18);
            col += 1;
        });

        const endCol = col - 1;

        worksheet.mergeCells(1, startCol, 1, endCol);
        worksheet.getCell(1, startCol).value = section.label;
    });

    worksheet.views = [{ state: "frozen", ySplit: 2 }];

    await workbook.xlsx.writeFile(OUTPUT_PATH);

    console.log(`Template erzeugt: ${OUTPUT_PATH}`);
}

main().catch((error) => {
    console.error("Fehler beim Erzeugen des Import_Raw_Financials Templates:");
    console.error(error);
    process.exit(1);
});
