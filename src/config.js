export const config = {
    research: {
        dataMode: "HISTORICAL_RESEARCH_SNAPSHOT",
        universeSegment: "MID_CAP",
        researchObjective: "MID_CAP_EARNINGS_COMPARISON",

        researchPeriod: "2024_Q4",
        periodStart: "2024-10-01",
        periodEnd: "2024-12-31",

        earningsWindowStart: "2025-01-01",
        earningsWindowEnd: "2025-03-31",

        screeningDate: "2024-12-31",
        screeningDateMode: "EVENT_RELATIVE",
        screeningDateOffsetTradingDays: -20,

        measurementCutoffDate: "2025-04-29",
        measurementCutoffMode: "EARNINGS_WINDOW_END_PLUS_20_US_TRADING_DAYS",
    },

    universe: {
        source: "FMP_COMPANY_SCREENER",
        outputPath: "output/mid_cap/universe_candidates.json",

        limit: 200,

        country: "US",
        isActivelyTrading: true,

        marketCapBands: [
            {
                name: "MCAP_10000M_7500M",
                marketCapMin: 7_500_000_000,
                marketCapMax: 10_000_000_000,
                limit: 1000,
            },
            {
                name: "MCAP_7500M_5000M",
                marketCapMin: 5_000_000_000,
                marketCapMax: 7_500_000_000,
                limit: 1000,
            },
            {
                name: "MCAP_5000M_3500M",
                marketCapMin: 3_500_000_000,
                marketCapMax: 5_000_000_000,
                limit: 1000,
            },
            {
                name: "MCAP_3500M_2000M",
                marketCapMin: 2_000_000_000,
                marketCapMax: 3_500_000_000,
                limit: 1000,
            },
        ],
    },

    screening: {
        minimumPrice: 2,
        minimumAvgDailyDollarVolume: 5000000,
        minimumMarketCap: 2_000_000_000,
        maximumMarketCap: 10_000_000_000,
    },

    earningsApi: {
        useCache: true,
        maxNewRequestsPerRun: 25,
        cachePath: "data/cache/earnings_dates_cache.json",
    },

    excel: {
        outputPath: "output/mid_cap/mid_cap_v01_written.xlsx",
        controlFilePrefix: "mid-caps",
    },

    storage: {
        databasePath: "data/research_mid_caps.duckdb",
        researchRunsRoot: "data/research_runs_mid_caps",
    },
    // const DATABASE_PATH = "data/research.duckdb";
    // const DATABASE_PATH = "data/research_mid_caps.duckdb";
    // const RESEARCH_RUNS_ROOT = "data/research_runs";
    // const RESEARCH_RUNS_ROOT = "data/research_runs_mid_caps";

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
                        minDelayBetweenRequestsMs: 250,
                        historicalYears: 5,
                    },

                    premiumTemporary: {
                        requestsPerMinute: 750,
                        safeRequestsPerMinute: 700,
                        minDelayBetweenRequestsMs: 90,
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
                        minDelayBetweenRequestsMs: 1200,
                        requestsPerDay: 100,
                        requestsPerMonth: 1000,
                        maxNewRequestsPerRun: 25,
                    },

                    proTemporary: {
                        requestsPerMinute: 300,
                        safeRequestsPerMinute: 280,
                        minDelayBetweenRequestsMs: 250,
                        requestsPerDay: null,
                        requestsPerMonth: null,
                        maxNewRequestsPerRun: null,
                    },
                },
            },
        },
    },
};
