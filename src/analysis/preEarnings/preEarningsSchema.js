/**
 * preEarningsSchema.js
 *
 * Zweck:
 * - definiert die spätere Output-Struktur für Pre-Earnings-Behavior
 * - noch keine Preislogik
 * - D-Tage basieren später auf echten US-Handelstagen aus calendar/usMarketCalendar.js
 */

export const preEarningsOffsets = [-20, -10, -5, -1, 0];

export const preEarningsPriceFields = [
    "priceDMinus20",
    "priceDMinus10",
    "priceDMinus5",
    "priceDMinus1",
    "priceD0",
];

export const preEarningsReturnFields = [
    "returnDMinus20ToD0",
    "returnDMinus10ToD0",
    "returnDMinus5ToD0",
    "returnDMinus1ToD0",
];

export const preEarningsOutputFields = [
    "analysisId",
    "screeningId",
    "ticker",
    "company",
    "earningsDate",
    "d0TradingDate",

    "dateDMinus20",
    "dateDMinus10",
    "dateDMinus5",
    "dateDMinus1",
    "dateD0",

    ...preEarningsPriceFields,
    ...preEarningsReturnFields,

    "preEarningsRunupProfile",
    "preEarningsDataQualityFlag",
];
