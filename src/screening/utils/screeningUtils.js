/**
 * screeningUtils.js
 *
 * Zweck:
 * - enthält kleine Hilfsfunktionen für die Screening-Pipeline
 * - aktuell vor allem Datumsformatierung und Screening-ID-Erzeugung
 */

/**
 * Formatiert ein Datum als YYYY-MM-DD.
 */
export function toIsoDate(value) {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date.toISOString().slice(0, 10);
}

/**
 * Formatiert einen Timestamp für die Screening ID.
 * Beispiel: 2026-04-19T18-30-00Z
 */
export function toIdTimestamp(value) {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date
        .toISOString()
        .replace(/:/g, "-")
        .replace(/\.\d{3}Z$/, "Z");
}

/**
 * Screening ID Format:
 * TICKER_YYYY-MM-DD_YYYY-MM-DDTHH-mm-ssZ
 *
 * Bedeutung:
 * - TICKER = Symbol des Unternehmens
 * - YYYY-MM-DD = Earnings Date
 * - YYYY-MM-DDTHH-mm-ssZ = technischer Snapshot-Zeitpunkt des Abrufs
 */
export function createScreeningId(ticker, earningsDate, fetchedAt) {
    const normalizedTicker = String(ticker || "")
        .trim()
        .toUpperCase();
    const normalizedEarningsDate = toIsoDate(earningsDate);
    const normalizedFetchedAt = toIdTimestamp(fetchedAt);

    if (!normalizedTicker || !normalizedFetchedAt) {
        return null;
    }

    if (!normalizedEarningsDate) {
        return `${normalizedTicker}_PENDING_${normalizedFetchedAt}`;
    }

    return `${normalizedTicker}_${normalizedEarningsDate}_${normalizedFetchedAt}`;
}
