/**
 * testTradingDayWindows.js
 *
 * Zweck:
 * - testet die Trading-Day-Logik für Pre-/Post-Earnings-Fenster
 * - noch keine Preislogik
 * - noch keine Returns
 */

import { getTradingDayWindow } from "../calendar/usMarketCalendar.js";

const testEvents = [
    {
        ticker: "TEST_WEEKEND_HOLIDAY",
        earningsDate: "2026-07-04",
        note: "Saturday after Independence Day observed",
    },
    {
        ticker: "TEST_GOOD_FRIDAY",
        earningsDate: "2026-04-03",
        note: "Good Friday, US market closed",
    },
    {
        ticker: "TEST_NORMAL_DAY",
        earningsDate: "2026-08-11",
        note: "Normal weekday example",
    },
    {
        ticker: "TEST_THANKSGIVING",
        earningsDate: "2026-11-26",
        note: "Thanksgiving, US market closed",
    },
];

const tradingDayOffsets = [-20, -10, -5, -1, 0, 1, 5, 10, 20];

function printTradingDayWindow(event) {
    const window = getTradingDayWindow(event.earningsDate, tradingDayOffsets);

    console.log("");
    console.log("========================================");
    console.log(`Ticker: ${event.ticker}`);
    console.log(`Earnings Date: ${event.earningsDate}`);
    console.log(`Note: ${event.note}`);
    console.log("Trading Day Window:");
    console.table(window);
}

function main() {
    console.log("Teste US Trading-Day-Windows...");
    console.log(`Offsets: ${tradingDayOffsets.join(", ")}`);

    testEvents.forEach(printTradingDayWindow);

    console.log("");
    console.log("Trading-Day-Window-Test abgeschlossen.");
}

main();
