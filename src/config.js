import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_DIR = path.resolve(__dirname, "../output");

const currentYear = new Date().getFullYear();

const CURRENT_YEAR_START = `${currentYear}-01-01`;
const CURRENT_YEAR_END = `${currentYear}-12-31`;

export const config = {
    source: "yahoo",
    symbols: ["AAPL", "MSFT", "NVDA"],
    range: "2y",
    interval: "1d",

    research: {
        screeningDate: "2026-05-28",
        researchPeriod: "2026_Q2",
    },

    earnings: {
        from: CURRENT_YEAR_START,
        to: CURRENT_YEAR_END,
        symbols: [
            "TALK",
            "EVGO",
            "ONDS",
            "BKSY",
            "SOUN",
            "LUNR",
            "RKLB",
            "ACHR",
            "JOBY",
            "BLDE",
            "ASTS",
            "KULR",
            "IONQ",
            "RGTI",
            "QBTS",
            "DNA",
            "RXRX",
            "BBAI",
            "AI",
            "HIMS",
            "SOFI",
            "OPEN",
            "WOLF",
            "PLUG",
            "CHPT",
        ],
        provider: "Financial Modeling Prep",
    },

    files: {
        earningsInput: path.join(OUTPUT_DIR, "earnings-test.json"),
        pricesInput: path.join(OUTPUT_DIR, "prices_yahoo_2y_1d.json"),
        datasetJsonOutput: path.join(OUTPUT_DIR, "import_raw_trades.json"),
        datasetCsvOutput: path.join(OUTPUT_DIR, "import_raw_trades.csv"),
        pricesSingleOutputDir: OUTPUT_DIR,
        // pricesCombinedOutput: path.join(OUTPUT_DIR, "prices_yahoo_2y_1d.json"),
        earningsOutput: path.join(OUTPUT_DIR, "earnings-test.json"),
    },

    screening: {
        minimumPrice: 2,
        minimumAvgDailyDollarVolume: 5000000,
        minimumMarketCap: 300000000,
        maximumMarketCap: 2000000000,
    },

    excel: {
        templatePath: "excel/small_cap_v26.xlsx",
        outputPath: "output/small_cap_v26_written.xlsx",
    },

    windows: [-20, -10, -5, -1, 0, 1, 5, 10, 20],
    returnWindows: [-20, -10, -5, -1, 1, 5, 10, 20],
};
