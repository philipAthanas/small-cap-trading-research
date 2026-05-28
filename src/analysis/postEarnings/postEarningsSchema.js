/**
 * postEarningsSchema.js
 *
 * Zweck:
 * - definiert die spätere Output-Struktur für Post-Earnings-Behavior
 * - noch keine Preislogik
 * - D-Tage basieren später auf echten US-Handelstagen aus calendar/usMarketCalendar.js
 */

export const postEarningsOffsets = [0, 1, 5, 10, 20];

export const postEarningsPriceFields = [
    "priceD0",
    "priceDPlus1",
    "priceDPlus5",
    "priceDPlus10",
    "priceDPlus20",
];

export const postEarningsReturnFields = [
    "returnD0ToDPlus1",
    "returnD0ToDPlus5",
    "returnD0ToDPlus10",
    "returnD0ToDPlus20",
];

export const postEarningsOutputFields = [
    "analysisId",
    "screeningId",
    "ticker",
    "company",
    "earningsDate",
    "d0TradingDate",

    "dateD0",
    "dateDPlus1",
    "dateDPlus5",
    "dateDPlus10",
    "dateDPlus20",

    ...postEarningsPriceFields,
    ...postEarningsReturnFields,

    "postEarningsDriftProfile",
    "postEarningsDataQualityFlag",
];
