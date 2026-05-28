import "dotenv/config";

import { fetchFinancialRawData } from "./fetchFinancialRawData.js";

async function main() {
    const ticker = "ONDS";
    const apiKey = process.env.FMP_API_KEY;

    const result = await fetchFinancialRawData({
        ticker,
        apiKey,
        screeningDate: "2026-05-18T00:00:00",
    });

    console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
    console.error("Fehler beim Test von fetchFinancialRawData:");
    console.error(error);
    process.exit(1);
});
