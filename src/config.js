export const config = {
    research: {
        researchPeriod: "2026_Q1",
        periodStart: "2026-01-01",
        periodEnd: "2026-03-31",

        // Berichtssaison-Fenster für das untersuchte Quartal.
        // Für 2026_Q1 liegen die Earnings typischerweise im Folgequartal.
        earningsWindowStart: "2026-04-01",
        earningsWindowEnd: "2026-06-30",

        dataMode: "HISTORICAL_RESEARCH_SNAPSHOT",

        // Für historischen Snapshot:
        screeningDate: "2026-03-31",

        // Bestehende Pipeline-Felder: vorerst behalten.
        // Achtung: Für historische Snapshot-Archivierung nicht führend.
        screeningDateMode: "EVENT_RELATIVE",
        screeningDateOffsetTradingDays: -20,

        // Neue I59-Archivierungs-/Vollständigkeitslogik:
        measurementCutoffDate: "2026-04-30",
        measurementCutoffMode: "PERIOD_END_PLUS_21_US_TRADING_DAYS",
    },

    universe: {
        source: "FMP_COMPANY_SCREENER",
        outputPath: "output/universe_candidates.json",

        // Erst klein testen, nicht sofort massiv skalieren.
        limit: 200,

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
    apiGovernance: {
        enabled: true,

        statePath: "data/runtime/api_request_state.json",

        providers: {
            fmp: {
                activePlan: "starter",

                plans: {
                    starter: {
                        requestsPerMinute: 300,
                        safeRequestsPerMinute: 280,
                        historicalYears: 5,
                    },

                    premiumTemporary: {
                        requestsPerMinute: 750,
                        safeRequestsPerMinute: 700,
                        historicalYears: 30,
                    },
                },
            },

            earningsApi: {
                activePlan: "proTemporary",

                plans: {
                    freeTrial: {
                        requestsPerMinute: 60,
                        safeRequestsPerMinute: 50,
                        requestsPerDay: 100,
                        requestsPerMonth: 1000,
                        maxNewRequestsPerRun: 25,
                    },

                    proTemporary: {
                        requestsPerMinute: 300,
                        safeRequestsPerMinute: 280,
                        requestsPerDay: null,
                        requestsPerMonth: null,
                        maxNewRequestsPerRun: null,
                    },
                },
            },
        },
    },
};
