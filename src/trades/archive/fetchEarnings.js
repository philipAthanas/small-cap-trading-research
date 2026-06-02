/**
 * fetchEarnings.js
 *
 * Zweck:
 * - lädt Earnings-Kalenderdaten für die aktuelle Trades-/Event-Pipeline
 * - speichert die Rohdaten als JSON für die weitere Verarbeitung
 * - nutzt aktuell den konfigurierten Anbieter für Earnings-Daten
 *
 * Hinweis:
 * - die Datei gehört fachlich zur Trades-Pipeline
 * - die zugrunde liegende Provider-Logik soll langfristig austauschbar bleiben
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import "dotenv/config";
import { config } from "../../config.js";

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

export async function fetchEarnings({ from, to, symbols = [] }) {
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

async function saveJson(filePath, payload) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");

    return filePath;
}

async function main() {
    try {
        const { from, to, symbols, provider } = config.earnings;

        const earnings = await fetchEarnings({ from, to, symbols });

        console.log(`Loaded earnings rows: ${earnings.length}`);

        const result = {
            meta: {
                provider,
                from,
                to,
                symbols,
                fetchedAt: new Date().toISOString(),
                rowCount: earnings.length,
            },
            data: earnings,
        };

        const filePath = await saveJson(config.files.earningsOutput, result);

        console.log(`Saved file: ${filePath}`);
    } catch (error) {
        console.error("fetchEarnings failed:");
        console.error(error);
        process.exit(1);
    }
}

if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
