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
        throw new Error(`HTTP ${response.status} für ${url}`);
    }

    return response.json();
}

function parseDate(value) {
    if (!value) {
        return null;
    }

    // FMP liefert z. B. "2026-05-15 16:34:54"
    // JavaScript versteht ISO-Format zuverlässiger.
    const normalizedValue = String(value).replace(" ", "T");

    const date = new Date(normalizedValue);

    return Number.isNaN(date.getTime()) ? null : date;
}

function isKnownBeforeScreeningDate(financialAcceptedDate, screeningDate) {
    const accepted = parseDate(financialAcceptedDate);
    const decision = parseDate(screeningDate);

    if (!accepted || !decision) {
        return false;
    }

    return accepted <= decision;
}

function selectLatestKnownQuarter(rows, screeningDate) {
    if (!Array.isArray(rows)) {
        return null;
    }

    const validRows = rows
        .filter((row) => row.acceptedDate)
        .filter((row) =>
            isKnownBeforeScreeningDate(row.acceptedDate, screeningDate),
        )
        .sort((a, b) => {
            const dateA = parseDate(a.acceptedDate);
            const dateB = parseDate(b.acceptedDate);

            return dateB - dateA;
        });

    return validRows[0] ?? null;
}

function printQuarterSelectionResult(label, rows, screeningDate) {
    console.log("\n========================================");
    console.log(label);
    console.log("========================================");
    console.log("Decision Date:", screeningDate);
    console.log("Geladene Quartale:", rows.length);

    console.log("\nAlle geladenen Quartale:");
    rows.forEach((row) => {
        console.log({
            date: row.date,
            fiscalYear: row.fiscalYear,
            period: row.period,
            acceptedDate: row.acceptedDate,
            knownBeforeScreeningDate: isKnownBeforeScreeningDate(
                row.acceptedDate,
                screeningDate,
            ),
        });
    });

    const selectedQuarter = selectLatestKnownQuarter(rows, screeningDate);

    console.log("\nAusgewähltes Quartal:");

    if (!selectedQuarter) {
        console.log("Kein Quartal war zum Decision Date bekannt.");
        return;
    }

    console.log({
        date: selectedQuarter.date,
        fiscalYear: selectedQuarter.fiscalYear,
        period: selectedQuarter.period,
        acceptedDate: selectedQuarter.acceptedDate,
    });
}

async function main() {
    const apiKey = process.env.FMP_API_KEY;
    const ticker = "ONDS";

    if (!apiKey) {
        throw new Error("FMP_API_KEY fehlt in .env");
    }

    const url = buildUrl(
        "/stable/income-statement",
        {
            symbol: ticker,
            period: "quarter",
            limit: 8,
        },
        apiKey,
    );

    console.log("Teste Auswahl des letzten bekannten Financial Quarters");
    console.log("Ticker:", ticker);
    console.log("URL:");
    console.log(url.replace(apiKey, "API_KEY_HIDDEN"));

    const incomeStatementRows = await fetchJson(url);

    if (!Array.isArray(incomeStatementRows)) {
        throw new Error("FMP-Antwort ist kein Array.");
    }

    /**
     * Testfall 1:
     * Vor acceptedDate von Q1 2026.
     * Erwartung:
     * Q1 2026 darf NICHT verwendet werden.
     */
    printQuarterSelectionResult(
        "Testfall 1: Screening vor Q1-Veröffentlichung",
        incomeStatementRows,
        "2026-05-10T00:00:00",
    );

    /**
     * Testfall 2:
     * Nach acceptedDate von Q1 2026.
     * Erwartung:
     * Q1 2026 darf verwendet werden.
     */
    printQuarterSelectionResult(
        "Testfall 2: Screening nach Q1-Veröffentlichung",
        incomeStatementRows,
        "2026-05-18T00:00:00",
    );
}

main().catch((error) => {
    console.error("Fehler beim Test selectKnownFinancialQuarter:");
    console.error(error);
    process.exit(1);
});
