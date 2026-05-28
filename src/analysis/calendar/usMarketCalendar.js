/**
 * usMarketCalendar.js
 *
 * Zweck:
 * - zentrale Trading-Day-Logik für US-/NYSE-Handelstage
 * - Grundlage für spätere preEarnings- und postEarnings-Analysen
 *
 * Quellenbasis:
 * - Offizielle NYSE/ICE Holiday and Early Closing Calendar Veröffentlichungen
 * - Projekt-Referenz: altes Excel-Blatt Raw_Data / US_Market_Holidays
 *
 * Methodische Entscheidung:
 * - Full market holidays = keine Trading Days
 * - Early closes = weiterhin Trading Days, weil Kursdaten existieren
 */

export const usMarketHolidays = [
    // 2020
    { date: "2020-01-01", name: "New Year's Day" },
    { date: "2020-01-20", name: "Martin Luther King Jr. Day" },
    { date: "2020-02-17", name: "Washington's Birthday / Presidents' Day" },
    { date: "2020-04-10", name: "Good Friday" },
    { date: "2020-05-25", name: "Memorial Day" },
    { date: "2020-07-03", name: "Independence Day observed" },
    { date: "2020-09-07", name: "Labor Day" },
    { date: "2020-11-26", name: "Thanksgiving Day" },
    { date: "2020-12-25", name: "Christmas Day" },

    // 2021
    { date: "2021-01-01", name: "New Year's Day" },
    { date: "2021-01-18", name: "Martin Luther King Jr. Day" },
    { date: "2021-02-15", name: "Washington's Birthday / Presidents' Day" },
    { date: "2021-04-02", name: "Good Friday" },
    { date: "2021-05-31", name: "Memorial Day" },
    { date: "2021-07-05", name: "Independence Day observed" },
    { date: "2021-09-06", name: "Labor Day" },
    { date: "2021-11-25", name: "Thanksgiving Day" },
    { date: "2021-12-24", name: "Christmas Day observed" },

    // 2022
    // Note: New Year's Day 2022 fell on Saturday; NYSE did not close on Dec 31, 2021 as an observed holiday.
    { date: "2022-01-17", name: "Martin Luther King Jr. Day" },
    { date: "2022-02-21", name: "Washington's Birthday / Presidents' Day" },
    { date: "2022-04-15", name: "Good Friday" },
    { date: "2022-05-30", name: "Memorial Day" },
    {
        date: "2022-06-20",
        name: "Juneteenth National Independence Day observed",
    },
    { date: "2022-07-04", name: "Independence Day" },
    { date: "2022-09-05", name: "Labor Day" },
    { date: "2022-11-24", name: "Thanksgiving Day" },
    { date: "2022-12-26", name: "Christmas Day observed" },

    // 2023
    { date: "2023-01-02", name: "New Year's Day observed" },
    { date: "2023-01-16", name: "Martin Luther King Jr. Day" },
    { date: "2023-02-20", name: "Washington's Birthday / Presidents' Day" },
    { date: "2023-04-07", name: "Good Friday" },
    { date: "2023-05-29", name: "Memorial Day" },
    { date: "2023-06-19", name: "Juneteenth National Independence Day" },
    { date: "2023-07-04", name: "Independence Day" },
    { date: "2023-09-04", name: "Labor Day" },
    { date: "2023-11-23", name: "Thanksgiving Day" },
    { date: "2023-12-25", name: "Christmas Day" },

    // 2024
    { date: "2024-01-01", name: "New Year's Day" },
    { date: "2024-01-15", name: "Martin Luther King Jr. Day" },
    { date: "2024-02-19", name: "Washington's Birthday / Presidents' Day" },
    { date: "2024-03-29", name: "Good Friday" },
    { date: "2024-05-27", name: "Memorial Day" },
    { date: "2024-06-19", name: "Juneteenth National Independence Day" },
    { date: "2024-07-04", name: "Independence Day" },
    { date: "2024-09-02", name: "Labor Day" },
    { date: "2024-11-28", name: "Thanksgiving Day" },
    { date: "2024-12-25", name: "Christmas Day" },

    // 2025
    { date: "2025-01-01", name: "New Year's Day" },
    { date: "2025-01-09", name: "National Day of Mourning" },
    { date: "2025-01-20", name: "Martin Luther King Jr. Day" },
    { date: "2025-02-17", name: "Washington's Birthday / Presidents' Day" },
    { date: "2025-04-18", name: "Good Friday" },
    { date: "2025-05-26", name: "Memorial Day" },
    { date: "2025-06-19", name: "Juneteenth National Independence Day" },
    { date: "2025-07-04", name: "Independence Day" },
    { date: "2025-09-01", name: "Labor Day" },
    { date: "2025-11-27", name: "Thanksgiving Day" },
    { date: "2025-12-25", name: "Christmas Day" },

    // 2026
    { date: "2026-01-01", name: "New Year's Day" },
    { date: "2026-01-19", name: "Martin Luther King Jr. Day" },
    { date: "2026-02-16", name: "Washington's Birthday / Presidents' Day" },
    { date: "2026-04-03", name: "Good Friday" },
    { date: "2026-05-25", name: "Memorial Day" },
    { date: "2026-06-19", name: "Juneteenth National Independence Day" },
    { date: "2026-07-03", name: "Independence Day observed" },
    { date: "2026-09-07", name: "Labor Day" },
    { date: "2026-11-26", name: "Thanksgiving Day" },
    { date: "2026-12-25", name: "Christmas Day" },

    // 2027
    { date: "2027-01-01", name: "New Year's Day" },
    { date: "2027-01-18", name: "Martin Luther King Jr. Day" },
    { date: "2027-02-15", name: "Washington's Birthday / Presidents' Day" },
    { date: "2027-03-26", name: "Good Friday" },
    { date: "2027-05-31", name: "Memorial Day" },
    {
        date: "2027-06-18",
        name: "Juneteenth National Independence Day observed",
    },
    { date: "2027-07-05", name: "Independence Day observed" },
    { date: "2027-09-06", name: "Labor Day" },
    { date: "2027-11-25", name: "Thanksgiving Day" },
    { date: "2027-12-24", name: "Christmas Day observed" },
];

/**
 * Early closes are documented for reference, but they are still trading days
 * for our D-20/D0/D+20 logic because price data exists.
 */
export const usMarketEarlyCloses = [
    // 2020
    { date: "2020-11-27", name: "Day after Thanksgiving early close" },
    { date: "2020-12-24", name: "Christmas Eve early close" },

    // 2021
    { date: "2021-11-26", name: "Day after Thanksgiving early close" },

    // 2022
    { date: "2022-11-25", name: "Day after Thanksgiving early close" },

    // 2023
    { date: "2023-07-03", name: "Day before Independence Day early close" },
    { date: "2023-11-24", name: "Day after Thanksgiving early close" },

    // 2024
    { date: "2024-07-03", name: "Day before Independence Day early close" },
    { date: "2024-11-29", name: "Day after Thanksgiving early close" },
    { date: "2024-12-24", name: "Christmas Eve early close" },

    // 2025
    { date: "2025-07-03", name: "Day before Independence Day early close" },
    { date: "2025-11-28", name: "Day after Thanksgiving early close" },
    { date: "2025-12-24", name: "Christmas Eve early close" },

    // 2026
    { date: "2026-11-27", name: "Day after Thanksgiving early close" },
    { date: "2026-12-24", name: "Christmas Eve early close" },

    // 2027
    { date: "2027-11-26", name: "Day after Thanksgiving early close" },
];

const holidayDateSet = new Set(usMarketHolidays.map((holiday) => holiday.date));
const earlyCloseDateSet = new Set(usMarketEarlyCloses.map((day) => day.date));

function toDateOnlyString(dateInput) {
    if (typeof dateInput === "string") {
        return dateInput.slice(0, 10);
    }

    if (dateInput instanceof Date) {
        return dateInput.toISOString().slice(0, 10);
    }

    throw new Error(`Invalid date input: ${dateInput}`);
}

function parseDateOnly(dateInput) {
    const dateString = toDateOnlyString(dateInput);
    return new Date(`${dateString}T00:00:00.000Z`);
}

function addCalendarDays(dateInput, days) {
    const date = parseDateOnly(dateInput);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export function isWeekend(dateInput) {
    const date = parseDateOnly(dateInput);
    const day = date.getUTCDay();

    return day === 0 || day === 6;
}

export function isUsMarketHoliday(dateInput) {
    const dateString = toDateOnlyString(dateInput);
    return holidayDateSet.has(dateString);
}

export function isUsMarketEarlyClose(dateInput) {
    const dateString = toDateOnlyString(dateInput);
    return earlyCloseDateSet.has(dateString);
}

export function getUsMarketHolidayName(dateInput) {
    const dateString = toDateOnlyString(dateInput);
    const holiday = usMarketHolidays.find((item) => item.date === dateString);

    return holiday?.name ?? null;
}

export function isTradingDay(dateInput) {
    return !isWeekend(dateInput) && !isUsMarketHoliday(dateInput);
}

/**
 * Gibt den ersten Handelstag am oder nach dem angegebenen Datum zurück.
 *
 * Methodische Verwendung:
 * - D0 = erster tatsächlicher US-Handelstag am oder nach Earnings Date.
 * - Wenn Earnings Date auf Wochenende/Feiertag fällt, wird D0 nach vorne verschoben.
 */
export function getTradingDayOnOrAfter(dateInput) {
    let currentDate = toDateOnlyString(dateInput);

    while (!isTradingDay(currentDate)) {
        currentDate = addCalendarDays(currentDate, 1);
    }

    return currentDate;
}

/**
 * Gibt den letzten Handelstag am oder vor dem angegebenen Datum zurück.
 */
export function getTradingDayOnOrBefore(dateInput) {
    let currentDate = toDateOnlyString(dateInput);

    while (!isTradingDay(currentDate)) {
        currentDate = addCalendarDays(currentDate, -1);
    }

    return currentDate;
}

/**
 * Addiert oder subtrahiert echte US-Handelstage.
 *
 * offset = 0:
 * - gibt den Handelstag am oder nach dem Datum zurück
 *
 * offset > 0:
 * - zählt x Handelstage nach D0
 *
 * offset < 0:
 * - zählt x Handelstage vor D0
 */
export function addTradingDays(dateInput, offset) {
    if (!Number.isInteger(offset)) {
        throw new Error(
            `Trading day offset must be an integer. Received: ${offset}`,
        );
    }

    let currentDate = getTradingDayOnOrAfter(dateInput);

    if (offset === 0) {
        return currentDate;
    }

    const direction = offset > 0 ? 1 : -1;
    let remainingTradingDays = Math.abs(offset);

    while (remainingTradingDays > 0) {
        currentDate = addCalendarDays(currentDate, direction);

        if (isTradingDay(currentDate)) {
            remainingTradingDays -= 1;
        }
    }

    return currentDate;
}

export function subtractTradingDays(dateInput, offset) {
    if (!Number.isInteger(offset) || offset < 0) {
        throw new Error(
            `subtractTradingDays expects a positive integer. Received: ${offset}`,
        );
    }

    return addTradingDays(dateInput, -offset);
}

/**
 * Erzeugt ein Trading-Day-Window für Earnings-Analysen.
 *
 * Beispiel:
 * getTradingDayWindow("2026-08-11", [-20, -10, -5, -1, 0, 1, 5, 10, 20])
 */
export function getTradingDayWindow(dateInput, offsets) {
    if (!Array.isArray(offsets)) {
        throw new Error("offsets must be an array.");
    }

    const d0 = getTradingDayOnOrAfter(dateInput);

    return offsets.reduce((result, offset) => {
        result[`D${offset >= 0 ? "+" : ""}${offset}`] = addTradingDays(
            d0,
            offset,
        );
        return result;
    }, {});
}
