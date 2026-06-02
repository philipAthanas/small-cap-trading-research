export const config = {
    research: {
        researchPeriod: "2026_Q1",
        periodStart: "2026-01-01",
        periodEnd: "2026-03-31",

        // Für historische Tests:
        // screeningDate wird später pro Earnings Event berechnet,
        // nicht mehr als fixer globaler Stichtag.
        screeningDateMode: "EVENT_RELATIVE",
        screeningDateOffsetTradingDays: -20,
    },

    universe: {
        source: "FMP_COMPANY_SCREENER",
        outputPath: "output/universe_candidates.json",

        // Erst klein testen, nicht sofort massiv skalieren.
        limit: 100,

        // Technische Vorauswahl über FMP.
        country: "US",
        isActivelyTrading: true,
    },

    screening: {
        minimumPrice: 2,
        minimumAvgDailyDollarVolume: 5000000,
        minimumMarketCap: 300000000,
        maximumMarketCap: 2000000000,
    },

    earningsApi: {
        useCache: true,
        maxNewRequestsPerRun: 25,
        cachePath: "data/cache/earnings_dates_cache.json",
    },

    excel: {
        outputPath: "output/small_cap_v26_written.xlsx",
    },
};
