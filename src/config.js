export const config = {
    research: {
        screeningDate: "2026-05-28",
        researchPeriod: "2026_Q2",
    },

    universe: {
        symbols: [
            "TALK",
            "EVGO",
            "ONDS",
            "BKSY",
            "SOUN",
            "LUNR",
            "RKLB",
            "ACHR",
            "JOBY",
            "BLDE",
            "ASTS",
            "KULR",
            "IONQ",
            "RGTI",
            "QBTS",
            "DNA",
            "RXRX",
            "BBAI",
            "AI",
            "HIMS",
            "SOFI",
            "OPEN",
            "WOLF",
            "PLUG",
            "CHPT",
        ],
    },

    screening: {
        minimumPrice: 2,
        minimumAvgDailyDollarVolume: 5000000,
        minimumMarketCap: 300000000,
        maximumMarketCap: 2000000000,
    },

    excel: {
        outputPath: "output/small_cap_v26_written.xlsx",
    },
};
