// src/analysis/preEarnings/preEarningsSchema.js

/**
 * Historical Pre-Event Price Behavior Schema
 *
 * Zweck:
 * Dieses Schema definiert die reine Messstruktur für Kursbewegungen
 * vor einem Earnings Event.
 *
 * Wichtig:
 * - Keine Bewertung
 * - Keine Trendklassifikation
 * - Keine Score-Interpretation
 * - Keine Sektor-/Fundamental-Analyse
 *
 * Diese Datei beschreibt nur:
 * - Identität / Join-Felder
 * - Earnings-Event-Felder
 * - feste Pre-Event-Handelstagsfenster
 * - Preise je D-Offset
 * - Returns relativ zu D-20
 * - High/Low im D-20-bis-D0-Fenster
 * - technische Preisdatendokumentation
 */

export const preEarningsOffsets = [-20, -15, -10, -7, -5, -4, -3, -2, -1, 0];

export const preEarningsIdentityFields = [
    "analysisId",
    "screeningId",
    "ticker",
    "company",
    "screeningDate",
    "researchPeriod",
];

export const preEarningsEventFields = [
    "resolvedEarningsDate",
    "earningsTime",
    "earningsDateStatus",
    "earningsDateSource",
];

export const preEarningsBaseFields = ["preEventD20Date", "preEventD20Price"];

export const preEarningsPriceFields = [
    "priceDMinus20",
    "priceDMinus15",
    "priceDMinus10",
    "priceDMinus7",
    "priceDMinus5",
    "priceDMinus4",
    "priceDMinus3",
    "priceDMinus2",
    "priceDMinus1",
    "priceD0",
];

export const preEarningsReturnFields = [
    "returnDMinus20FromD20Pct",
    "returnDMinus15FromD20Pct",
    "returnDMinus10FromD20Pct",
    "returnDMinus7FromD20Pct",
    "returnDMinus5FromD20Pct",
    "returnDMinus4FromD20Pct",
    "returnDMinus3FromD20Pct",
    "returnDMinus2FromD20Pct",
    "returnDMinus1FromD20Pct",
    "returnD0FromD20Pct",
];

export const preEarningsHighLowFields = [
    "preEventHighPrice",
    "preEventHighDate",
    "preEventHighDayOffset",
    "preEventHighReturnFromD20Pct",

    "preEventLowPrice",
    "preEventLowDate",
    "preEventLowDayOffset",
    "preEventLowReturnFromD20Pct",
];

export const preEarningsTechnicalFields = [
    "priceDataSource",
    "priceFetchedAt",
    "priceDataStatus",
    "priceDataQualityFlag",
    "notes",
];

export const preEarningsOutputFields = [
    ...preEarningsIdentityFields,
    ...preEarningsEventFields,
    ...preEarningsBaseFields,
    ...preEarningsPriceFields,
    ...preEarningsReturnFields,
    ...preEarningsHighLowFields,
    ...preEarningsTechnicalFields,
];

export const preEarningsOutputFileName =
    "historical_pre_event_price_behavior.json";

export const preEarningsOutputMeta = {
    source: "buildPreEarningsBehavior.js",
    analysisLayer: "Historical_Pre_Event_Price_Behavior",
    purpose:
        "Measure raw pre-earnings price behavior from D-20 to D0 without interpretation or scoring.",
    eventWindow: {
        startOffset: -20,
        endOffset: 0,
        offsetType: "TRADING_DAYS",
    },
    baseline: {
        field: "preEventD20Price",
        description:
            "All pre-event returns are calculated relative to the D-20 trading-day price.",
    },
};
