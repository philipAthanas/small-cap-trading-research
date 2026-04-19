/**
 * calcReturns.js
 *
 * Zweck:
 * - kleiner Test zur Berechnung einfacher Forward-Returns auf Basis einer Preisdatei
 * - dient nur zum Prüfen der Return-Logik an Beispieldaten
 * - ist aktuell kein produktiver Bestandteil der Projekt-Pipeline
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function calcReturns() {
    const filePath = path.resolve(
        __dirname,
        "../output/prices_yahoo_2y_1d.json",
    );

    const raw = await fs.readFile(filePath, "utf-8");
    const json = JSON.parse(raw);

    const prices = json.data["AAPL"];

    for (let i = 0; i < prices.length; i++) {
        const curr = prices[i];

        // D+1
        if (i + 1 < prices.length) {
            const next = prices[i + 1];
            curr.d1 = (next.close - curr.close) / curr.close;
        }

        // D+5
        if (i + 5 < prices.length) {
            const future = prices[i + 5];
            curr.d5 = (future.close - curr.close) / curr.close;
        }
    }

    console.log("Sample:", prices.slice(0, 5));
    console.log("Count:", prices.length);
}

calcReturns().catch(console.error);
