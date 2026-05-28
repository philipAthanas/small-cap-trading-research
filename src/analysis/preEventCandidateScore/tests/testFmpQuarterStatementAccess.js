import "dotenv/config";

const FMP_BASE_URL = "https://financialmodelingprep.com";

function buildUrl(endpoint, params = {}, apiKey) {
    const url = new URL(`${FMP_BASE_URL}${endpoint}`);

    Object.entries({
        ...params,
        apikey: apiKey,
    }).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, value);
        }
    });

    return url.toString();
}

async function fetchJson(url) {
    const response = await fetch(url);

    if (!response.ok) {
        return {
            ok: false,
            status: response.status,
            statusText: response.statusText,
            data: null,
        };
    }

    const data = await response.json();

    return {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        data,
    };
}

function printEndpointResult(label, result) {
    console.log("\n========================================");
    console.log(label);
    console.log("========================================");

    console.log("HTTP:", result.status, result.statusText);

    if (!result.ok) {
        console.log("Status: NICHT VERFÜGBAR / FEHLER");
        return;
    }

    if (!Array.isArray(result.data)) {
        console.log("Antwort ist kein Array.");
        console.log(result.data);
        return;
    }

    console.log("Anzahl Datensätze:", result.data.length);

    if (result.data.length === 0) {
        console.log("Status: LEER");
        return;
    }

    const firstRow = result.data[0];

    console.log("Erster Datensatz - verfügbare Felder:");
    console.log(Object.keys(firstRow));

    console.log("Erster Datensatz - relevante Datumsfelder:");
    console.log({
        date: firstRow.date ?? null,
        calendarYear: firstRow.calendarYear ?? null,
        period: firstRow.period ?? null,
        fillingDate: firstRow.fillingDate ?? null,
        acceptedDate: firstRow.acceptedDate ?? null,
        reportedCurrency: firstRow.reportedCurrency ?? null,
    });

    console.log("Erster Datensatz - Beispielwerte:");
    console.log({
        revenue: firstRow.revenue ?? null,
        grossProfit: firstRow.grossProfit ?? null,
        operatingIncome: firstRow.operatingIncome ?? null,
        cashAndCashEquivalents: firstRow.cashAndCashEquivalents ?? null,
        totalDebt: firstRow.totalDebt ?? null,
        operatingCashFlow: firstRow.operatingCashFlow ?? null,
        capitalExpenditure: firstRow.capitalExpenditure ?? null,
        freeCashFlow: firstRow.freeCashFlow ?? null,
    });
}

async function main() {
    const apiKey = process.env.FMP_API_KEY;
    const ticker = "ONDS";

    if (!apiKey) {
        throw new Error("FMP_API_KEY fehlt in .env");
    }

    console.log("Teste FMP Quarter Statement Access");
    console.log("Ticker:", ticker);

    const endpoints = [
        {
            label: "Income Statement quarter",
            endpoint: "/stable/income-statement",
            params: {
                symbol: ticker,
                period: "quarter",
                limit: 4,
            },
        },
        {
            label: "Balance Sheet Statement quarter",
            endpoint: "/stable/balance-sheet-statement",
            params: {
                symbol: ticker,
                period: "quarter",
                limit: 4,
            },
        },
        {
            label: "Cash Flow Statement quarter",
            endpoint: "/stable/cash-flow-statement",
            params: {
                symbol: ticker,
                period: "quarter",
                limit: 4,
            },
        },
        {
            label: "Financial Reports Dates",
            endpoint: "/stable/financial-reports-dates",
            params: {
                symbol: ticker,
            },
        },
    ];

    for (const item of endpoints) {
        const url = buildUrl(item.endpoint, item.params, apiKey);

        console.log("\nURL:");
        console.log(url.replace(apiKey, "API_KEY_HIDDEN"));

        const result = await fetchJson(url);

        printEndpointResult(item.label, result);
    }
}

main().catch((error) => {
    console.error("Fehler beim FMP Quarter Statement Access Test:");
    console.error(error);
    process.exit(1);
});
