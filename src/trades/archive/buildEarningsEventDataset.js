import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";

/**
 * buildEarningsEventDataset.js
 *
 * Zweck:
 * - liest Earnings-Events aus einer JSON-Datei
 * - liest kombinierte Preisreihen aus einer JSON-Datei
 * - verknüpft beides pro Symbol
 * - bestimmt einen Referenz-Handelstag (D0)
 * - baut pro Earnings-Event einen einheitlichen Event-Datensatz
 * - berechnet Returns relativ zu D0
 * - exportiert JSON + CSV
 *
 * Wichtige V1-Regel:
 * - Ohne BMO/AMC-Information nutzen wir den ersten Handelstag
 *   am oder nach dem Earnings-Datum als D0.
 * - Das ist bewusst einfach und muss später verfeinert werden.
 */

function toIsoDate(value) {
    if (!value) {
        return null;
    }

    const str = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        return str;
    }

    const date = new Date(str);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date.toISOString().slice(0, 10);
}

function createTradeId(symbol, eventDate) {
    const normalizedSymbol = String(symbol || "")
        .trim()
        .toUpperCase();
    const normalizedDate = toIsoDate(eventDate);

    if (!normalizedSymbol || !normalizedDate) {
        return null;
    }

    return `${normalizedSymbol}_${normalizedDate}`;
}

async function readJson(filePath) {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw);
}

function getEventDate(event) {
    return (
        toIsoDate(event.date) ||
        toIsoDate(event.reportDate) ||
        toIsoDate(event.earningsDate) ||
        toIsoDate(event.fiscalDateEnding)
    );
}

function findD0Index(series, eventDate) {
    return series.findIndex((row) => row.date >= eventDate);
}

function getPricePoint(series, baseIndex, offset) {
    const targetIndex = baseIndex + offset;

    if (targetIndex < 0 || targetIndex >= series.length) {
        return null;
    }

    const row = series[targetIndex];

    return {
        offset,
        index: targetIndex,
        date: row.date,
        open: row.open,
        high: row.high,
        low: row.low,
        close: row.close,
        volume: row.volume,
    };
}

function formatOffsetLabel(offset) {
    return offset < 0 ? `d${offset}` : `d+${offset}`;
}

function calculateReturn(basePoint, comparePoint) {
    if (!basePoint || !comparePoint) {
        return null;
    }

    if (
        typeof basePoint.close !== "number" ||
        typeof comparePoint.close !== "number"
    ) {
        return null;
    }

    if (basePoint.close === 0) {
        return null;
    }

    return Number((comparePoint.close / basePoint.close - 1).toFixed(6));
}

function buildReturns(pricePoints, returnWindows) {
    const d0 = pricePoints["d+0"] || null;
    const result = {};

    for (const offset of returnWindows) {
        const label = formatOffsetLabel(offset);
        result[`return_${label}`] = calculateReturn(
            d0,
            pricePoints[label] || null,
        );
    }

    return result;
}

function buildEventRecord(event, series, windows, returnWindows) {
    const symbol = String(event.symbol || "").toUpperCase();
    const eventDate = getEventDate(event);
    const tradeId = createTradeId(symbol, eventDate);

    if (!symbol) {
        return {
            status: "skipped",
            reason: "missing_symbol",
            rawEvent: event,
        };
    }

    if (!eventDate) {
        return {
            status: "skipped",
            symbol,
            reason: "missing_event_date",
            rawEvent: event,
        };
    }

    if (!Array.isArray(series) || series.length === 0) {
        return {
            status: "skipped",
            symbol,
            eventDate,
            reason: "missing_price_series",
            rawEvent: event,
        };
    }

    const d0Index = findD0Index(series, eventDate);

    if (d0Index === -1) {
        return {
            status: "skipped",
            symbol,
            eventDate,
            reason: "no_trading_day_on_or_after_event",
            rawEvent: event,
        };
    }

    const pricePoints = {};
    for (const offset of windows) {
        const label = formatOffsetLabel(offset);
        pricePoints[label] = getPricePoint(series, d0Index, offset);
    }

    const returns = buildReturns(pricePoints, returnWindows);

    return {
        status: "ok",
        tradeId,
        symbol,
        eventDate,
        d0Rule: "first_trading_day_on_or_after_event_date",
        d0Index,
        d0Date: pricePoints["d+0"]?.date || null,
        earningsEvent: {
            date: eventDate,
            time: event.time || null,
            fiscalDateEnding: toIsoDate(event.fiscalDateEnding),
            eps: event.eps ?? null,
            epsEstimated: event.epsEstimated ?? null,
            revenue: event.revenue ?? null,
            revenueEstimated: event.revenueEstimated ?? null,
        },
        pricePoints,
        returns,
    };
}

function buildDataset(
    earningsJson,
    pricesJson,
    windows = config.windows,
    returnWindows = config.returnWindows,
) {
    const earnings = Array.isArray(earningsJson?.data) ? earningsJson.data : [];
    const allPrices =
        pricesJson?.data && typeof pricesJson.data === "object"
            ? pricesJson.data
            : {};

    const events = earnings.map((event) => {
        const symbol = String(event.symbol || "").toUpperCase();
        const series = allPrices[symbol] || [];
        return buildEventRecord(event, series, windows, returnWindows);
    });

    const okCount = events.filter((item) => item.status === "ok").length;
    const skippedCount = events.length - okCount;

    return {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildEarningsEventDataset.js",
            totalEvents: events.length,
            okCount,
            skippedCount,
            windows,
            returnWindows,
            d0Rule: "first_trading_day_on_or_after_event_date",
        },
        data: events,
    };
}

function escapeCsvValue(value) {
    if (value === null || value === undefined) {
        return "";
    }

    const str = String(value);
    if (str.includes('"') || str.includes(",") || str.includes("\n")) {
        return `"${str.replaceAll('"', '""')}"`;
    }

    return str;
}

function buildCsvRows(dataset) {
    const headers = [
        "Trade ID",
        "Ticker",
        "Earnings Date",

        "Date D-20",
        "Price D-20",
        "Date D-10",
        "Price D-10",
        "Date D-5",
        "Price D-5",
        "Date D-1",
        "Price D-1",

        "Date D0",
        "Price D0 (Ref)",

        "Date D+1",
        "Price D+1",
        "Date D+5",
        "Price D+5",
        "Date D+10",
        "Price D+10",
        "Date D+20",
        "Price D+20",

        "Return D-20 %",
        "Return D-10 %",
        "Return D-5 %",
        "Return D-1 %",
        "Return D+1 %",
        "Return D+5 %",
        "Return D+10 %",
        "Return D+20 %",
    ];

    const rows = [headers.join(",")];

    for (const item of dataset.data) {
        const row = [
            item.tradeId ?? "",
            item.symbol ?? "",
            item.eventDate ?? "",

            item.pricePoints?.["d-20"]?.date ?? "",
            item.pricePoints?.["d-20"]?.close ?? "",
            item.pricePoints?.["d-10"]?.date ?? "",
            item.pricePoints?.["d-10"]?.close ?? "",
            item.pricePoints?.["d-5"]?.date ?? "",
            item.pricePoints?.["d-5"]?.close ?? "",
            item.pricePoints?.["d-1"]?.date ?? "",
            item.pricePoints?.["d-1"]?.close ?? "",

            item.pricePoints?.["d+0"]?.date ?? "",
            item.pricePoints?.["d+0"]?.close ?? "",

            item.pricePoints?.["d+1"]?.date ?? "",
            item.pricePoints?.["d+1"]?.close ?? "",
            item.pricePoints?.["d+5"]?.date ?? "",
            item.pricePoints?.["d+5"]?.close ?? "",
            item.pricePoints?.["d+10"]?.date ?? "",
            item.pricePoints?.["d+10"]?.close ?? "",
            item.pricePoints?.["d+20"]?.date ?? "",
            item.pricePoints?.["d+20"]?.close ?? "",

            item.returns?.["return_d-20"] ?? "",
            item.returns?.["return_d-10"] ?? "",
            item.returns?.["return_d-5"] ?? "",
            item.returns?.["return_d-1"] ?? "",
            item.returns?.["return_d+1"] ?? "",
            item.returns?.["return_d+5"] ?? "",
            item.returns?.["return_d+10"] ?? "",
            item.returns?.["return_d+20"] ?? "",
        ].map(escapeCsvValue);

        rows.push(row.join(","));
    }

    return rows.join("\n");
}

async function saveJson(filePath, payload) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");
}

async function saveCsv(filePath, csvContent) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, csvContent, "utf-8");
}

async function main() {
    try {
        const earningsJson = await readJson(config.files.earningsInput);
        const pricesJson = await readJson(config.files.pricesInput);

        const dataset = buildDataset(
            earningsJson,
            pricesJson,
            config.windows,
            config.returnWindows,
        );

        const csvContent = buildCsvRows(dataset);

        await saveJson(config.files.datasetJsonOutput, dataset);
        await saveCsv(config.files.datasetCsvOutput, csvContent);

        console.log(`Saved dataset JSON: ${config.files.datasetJsonOutput}`);
        console.log(`Saved dataset CSV: ${config.files.datasetCsvOutput}`);
        console.log(
            `Events: ${dataset.meta.totalEvents}, ok: ${dataset.meta.okCount}, skipped: ${dataset.meta.skippedCount}`,
        );
    } catch (error) {
        console.error("buildEarningsEventDataset failed:");
        console.error(error);
        process.exit(1);
    }
}

main();
