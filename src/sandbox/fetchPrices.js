/**
 * fetchPrices.js
 *
 * Zweck:
 * - kleiner EODHD-Test für historische Preisdaten
 * - dient nur zum Prüfen eines alternativen Datenanbieters
 * - ist aktuell kein produktiver Bestandteil der Projekt-Pipeline
 */

import "dotenv/config";

async function fetchPrices() {
    const apiKey = process.env.EODHD_API_KEY;

    if (!apiKey) {
        throw new Error("Missing EODHD_API_KEY");
    }

    const symbol = "AAPL.US"; // EODHD Format!
    const url = `https://eodhd.com/api/eod/${symbol}?api_token=${apiKey}&fmt=json&from=2024-01-01&to=2024-03-01`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`EODHD request failed: ${response.status}`);
    }

    const data = await response.json();

    console.log("Rows:", data.length);
    console.log("Sample:", data[0]);
}

fetchPrices().catch(console.error);
