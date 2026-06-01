// src/analysis/postEarnings/postEarningsSchema.js

/**
 * Historical Post-Event Price Behavior Schema
 *
 * Zweck:
 * Dieses Schema definiert die reine Messstruktur für Kursbewegungen
 * nach einem Earnings Event.
 *
 * Wichtig:
 * - Keine Bewertung
 * - Keine Drift-Klassifikation
 * - Keine Score-Interpretation
 * - Keine Sektor-/Fundamental-Analyse
 *
 * Diese Datei beschreibt nur:
 * - Identität / Join-Felder
 * - Earnings-Event-Felder
 * - feste Post-Event-Handelstagsfenster
 * - Preise je D-Offset
 * - Returns relativ zu D0
 * - High/Low im D0-bis-D+20-Fenster
 * - technische Preisdatendokumentation
 */

export const postEarningsOffsets = [0, 1, 2, 3, 4, 5, 7, 10, 15, 20];

export const postEarningsIdentityFields = [
    "analysisId",
    "screeningId",
    "ticker",
    "company",
    "screeningDate",
    "researchPeriod",
];

export const postEarningsEventFields = [
    "resolvedEarningsDate",
    "earningsTime",
    "earningsDateStatus",
    "earningsDateSource",
];

export const postEarningsBaseFields = ["postEventD0Date", "postEventD0Price"];

export const postEarningsPriceFields = [
    "priceD0",
    "priceDPlus1",
    "priceDPlus2",
    "priceDPlus3",
    "priceDPlus4",
    "priceDPlus5",
    "priceDPlus7",
    "priceDPlus10",
    "priceDPlus15",
    "priceDPlus20",
];

export const postEarningsReturnFields = [
    "returnD0FromD0Pct",
    "returnDPlus1FromD0Pct",
    "returnDPlus2FromD0Pct",
    "returnDPlus3FromD0Pct",
    "returnDPlus4FromD0Pct",
    "returnDPlus5FromD0Pct",
    "returnDPlus7FromD0Pct",
    "returnDPlus10FromD0Pct",
    "returnDPlus15FromD0Pct",
    "returnDPlus20FromD0Pct",
];

export const postEarningsHighLowFields = [
    "postEventHighPrice",
    "postEventHighDate",
    "postEventHighDayOffset",
    "postEventHighReturnFromD0Pct",

    "postEventLowPrice",
    "postEventLowDate",
    "postEventLowDayOffset",
    "postEventLowReturnFromD0Pct",
];

export const postEarningsTechnicalFields = [
    "priceDataSource",
    "priceFetchedAt",
    "priceDataStatus",
    "priceDataQualityFlag",
    "notes",
];

export const postEarningsOutputFields = [
    ...postEarningsIdentityFields,
    ...postEarningsEventFields,
    ...postEarningsBaseFields,
    ...postEarningsPriceFields,
    ...postEarningsReturnFields,
    ...postEarningsHighLowFields,
    ...postEarningsTechnicalFields,
];

export const postEarningsOutputFileName =
    "historical_post_event_price_behavior.json";

export const postEarningsOutputMeta = {
    source: "buildPostEarningsBehavior.js",
    analysisLayer: "Historical_Post_Event_Price_Behavior",
    purpose:
        "Measure raw post-earnings price behavior from D0 to D+20 without interpretation or scoring.",
    eventWindow: {
        startOffset: 0,
        endOffset: 20,
        offsetType: "TRADING_DAYS",
    },
    baseline: {
        field: "postEventD0Price",
        description:
            "All post-event returns are calculated relative to the D0 trading-day price.",
    },
};
