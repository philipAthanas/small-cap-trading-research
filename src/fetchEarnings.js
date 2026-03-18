import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import "dotenv/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_DIR = path.resolve(__dirname, "../output");

function buildEarningsUrl({ from, to }) {
    const apiKey = process.env.FMP_API_KEY;

    if (!apiKey) {
        throw new Error("Missing FMP_API_KEY in .env");
    }

    const url = new URL(
        "https://financialmodelingprep.com/stable/earnings-calendar",
    );
    url.searchParams.set("from", from);
    url.searchParams.set("to", to);
    url.searchParams.set("apikey", apiKey);

    return url.toString();
}

async function fetchEarnings({ from, to, symbols = [] }) {
    const url = buildEarningsUrl({ from, to });

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(
            `FMP request failed: ${response.status} ${response.statusText}`,
        );
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
        throw new Error("Unexpected API response: expected an array");
    }

    const normalizedSymbols = symbols.map((s) => s.toUpperCase());

    const filtered =
        normalizedSymbols.length === 0
            ? data
            : data.filter((item) =>
                  normalizedSymbols.includes(
                      String(item.symbol || "").toUpperCase(),
                  ),
              );

    return filtered;
}

async function saveJson(filename, payload) {
    await fs.mkdir(OUTPUT_DIR, { recursive: true });

    const fullPath = path.join(OUTPUT_DIR, filename);
    await fs.writeFile(fullPath, JSON.stringify(payload, null, 2), "utf-8");

    return fullPath;
}

async function main() {
    try {
        const from = "2025-10-01";
        const to = "2025-10-31";

        // bewusst klein halten für den ersten Test
        const symbols = ["BKSY", "TALK", "ONDS", "EVGO"];

        const earnings = await fetchEarnings({ from, to, symbols });

        console.log(`Loaded earnings rows: ${earnings.length}`);

        const result = {
            meta: {
                provider: "Financial Modeling Prep",
                from,
                to,
                symbols,
                fetchedAt: new Date().toISOString(),
                rowCount: earnings.length,
            },
            data: earnings,
        };

        const filePath = await saveJson("earnings-test.json", result);

        console.log(`Saved file: ${filePath}`);
    } catch (error) {
        console.error("fetchEarnings failed:");
        console.error(error);
        process.exit(1);
    }
}

main();
