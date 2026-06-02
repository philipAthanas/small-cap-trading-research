/**
 * fetchPricesYahoo.js
 *
 * Zweck:
 * - lädt historische Preisdaten über den aktuell verwendeten Yahoo-Adapter
 * - normalisiert die Yahoo-Antwort in das interne Preisformat des Projekts
 * - dient als provider-spezifische Quelle innerhalb der Trades-Pipeline
 *
 * Hinweis:
 * - die übergeordnete Preislogik des Projekts soll generisch bleiben
 * - ein Anbieterwechsel soll später nicht die Pipeline-Logik, sondern nur den Adapter betreffen
 */

import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";

const {
    symbols: SYMBOLS,
    range: RANGE,
    interval: INTERVAL,
    source: SOURCE,
} = config;

function buildYahooChartUrl(symbol, range, interval) {
    return `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${range}&interval=${interval}`;
}

function normalizeYahooPriceData(result) {
    const timestamps = result?.timestamp;
    const prices = result?.indicators?.quote?.[0];

    if (!timestamps || !prices) {
        return null;
    }

    const rawData = timestamps.map((ts, i) => ({
        date: new Date(ts * 1000).toISOString().split("T")[0],
        open: prices.open[i],
        high: prices.high[i],
        low: prices.low[i],
        close: prices.close[i],
        volume: prices.volume[i],
    }));

    const filteredData = rawData.filter((row) => row.close !== null);

    const byDate = new Map();
    for (const row of filteredData) {
        byDate.set(row.date, row);
    }

    return Array.from(byDate.values());
}

async function fetchPricesYahoo() {
    const outputDir = config.files.pricesSingleOutputDir;
    await fs.mkdir(outputDir, { recursive: true });

    const allData = {};

    for (const symbol of SYMBOLS) {
        const url = buildYahooChartUrl(symbol, RANGE, INTERVAL);
        const response = await fetch(url);

        if (!response.ok) {
            console.error(`Failed for ${symbol}: ${response.status}`);
            continue;
        }

        const json = await response.json();
        const result = json?.chart?.result?.[0];

        if (!result) {
            console.error(`Invalid Yahoo response for ${symbol}`);
            continue;
        }

        const data = normalizeYahooPriceData(result);

        if (!data) {
            console.error(`Could not normalize Yahoo data for ${symbol}`);
            continue;
        }

        allData[symbol] = data;

        const payload = {
            meta: {
                symbol,
                source: SOURCE,
                range: RANGE,
                interval: INTERVAL,
                rowCount: data.length,
                fetchedAt: new Date().toISOString(),
            },
            data,
        };

        const filePath = path.join(
            outputDir,
            `${symbol}_${RANGE}_${INTERVAL}.json`,
        );
        await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");

        console.log(`Saved ${symbol}: ${data.length}`);
    }

    const combinedPayload = {
        meta: {
            source: SOURCE,
            range: RANGE,
            interval: INTERVAL,
            symbols: SYMBOLS,
            fetchedAt: new Date().toISOString(),
        },
        data: allData,
    };

    const combinedFilePath = config.files.pricesCombinedOutput;

    await fs.writeFile(
        combinedFilePath,
        JSON.stringify(combinedPayload, null, 2),
        "utf-8",
    );

    console.log(`Saved combined file: ${combinedFilePath}`);
}

fetchPricesYahoo().catch(console.error);
