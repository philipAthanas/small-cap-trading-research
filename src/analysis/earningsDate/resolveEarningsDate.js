import dotenv from "dotenv";

dotenv.config();

const EARNINGS_API_BASE_URL = "https://api.earningsapi.com/v1";

function requireApiKey(provider) {
    if (provider === "EARNINGS_API") {
        const apiKey = process.env.EARNINGS_API_KEY;

        if (!apiKey) {
            throw new Error("Missing EARNINGS_API_KEY in .env");
        }

        return apiKey;
    }

    throw new Error(`Unsupported earnings date provider: ${provider}`);
}

function normalizeEarningsTime(value) {
    if (!value) {
        return "UNKNOWN";
    }

    const normalizedValue = String(value).trim().toLowerCase();

    if (
        [
            "time-pre-market",
            "pre",
            "before market open",
            "before_open",
            "bmo",
        ].includes(normalizedValue)
    ) {
        return "BMO";
    }

    if (
        [
            "time-after-hours",
            "after",
            "after market close",
            "after_close",
            "amc",
        ].includes(normalizedValue)
    ) {
        return "AMC";
    }

    return "UNKNOWN";
}

function normalizeDate(value) {
    if (!value) {
        return null;
    }

    // Erwartet im Idealfall YYYY-MM-DD.
    // Falls ein Timestamp kommt, nehmen wir nur den Datumsteil.
    return String(value).slice(0, 10);
}

function selectBestEarningsEvent(events, referenceDate = null) {
    if (!Array.isArray(events) || events.length === 0) {
        return null;
    }

    const normalizedEvents = events
        .map((event) => ({
            raw: event,
            date: normalizeDate(
                event.date || event.report_date || event.earnings_date,
            ),
        }))
        .filter((event) => event.date);

    if (normalizedEvents.length === 0) {
        return null;
    }

    if (!referenceDate) {
        return normalizedEvents[0];
    }

    const reference = normalizeDate(referenceDate);

    const futureOrSameEvents = normalizedEvents
        .filter((event) => event.date >= reference)
        .sort((a, b) => a.date.localeCompare(b.date));

    if (futureOrSameEvents.length > 0) {
        return futureOrSameEvents[0];
    }

    return normalizedEvents.sort((a, b) => b.date.localeCompare(a.date))[0];
}

async function fetchFromEarningsApi({ ticker, referenceDate = null }) {
    const apiKey = requireApiKey("EARNINGS_API");

    const params = new URLSearchParams();
    params.set("symbol", ticker);
    params.set("apikey", apiKey);

    const url = `${EARNINGS_API_BASE_URL}/earnings?${params.toString()}`;

    const response = await fetch(url, {
        method: "GET",
    });

    if (!response.ok) {
        const errorText = await response.text();

        return {
            success: false,
            provider: "EARNINGS_API",
            error: `EarningsAPI request failed: ${response.status} ${response.statusText} - ${errorText}`,
            rawResponse: null,
        };
    }

    const data = await response.json();
    const bestEvent = selectBestEarningsEvent(data, referenceDate);

    if (!bestEvent) {
        return {
            success: true,
            provider: "EARNINGS_API",
            earningsDate: null,
            earningsTime: "UNKNOWN",
            status: "MISSING",
            confidence: "NONE",
            rawResponse: data,
        };
    }

    const raw = bestEvent.raw;
    const earningsTime = normalizeEarningsTime(raw.time);

    return {
        success: true,
        provider: "EARNINGS_API",
        earningsDate: bestEvent.date,
        earningsTime,
        status: "FOUND",
        confidence: earningsTime === "UNKNOWN" ? "MEDIUM" : "HIGH",
        rawResponse: data,
    };
}

export async function resolveEarningsDate({
    ticker,
    company = null,
    referenceDate = null,
    provider = "EARNINGS_API",
}) {
    if (!ticker) {
        return {
            ticker: null,
            company,
            resolvedEarningsDate: null,
            earningsTime: "UNKNOWN",
            earningsDateStatus: "MISSING",
            earningsDateSource: "NONE",
            earningsDateConfidence: "NONE",
            providerAgreement: false,
            rawProviderResponse: null,
            error: "Missing ticker.",
        };
    }

    if (provider === "EARNINGS_API") {
        const result = await fetchFromEarningsApi({
            ticker,
            referenceDate,
        });

        if (!result.success) {
            return {
                ticker,
                company,
                resolvedEarningsDate: null,
                earningsTime: "UNKNOWN",
                earningsDateStatus: "MISSING",
                earningsDateSource: "EARNINGS_API",
                earningsDateConfidence: "NONE",
                providerAgreement: false,
                rawProviderResponse: result.rawResponse,
                error: result.error,
            };
        }

        return {
            ticker,
            company,
            resolvedEarningsDate: result.earningsDate,
            earningsTime: result.earningsTime,
            earningsDateStatus: result.status,
            earningsDateSource: result.provider,
            earningsDateConfidence: result.confidence,
            providerAgreement: false,
            rawProviderResponse: result.rawResponse,
            error: null,
        };
    }

    throw new Error(`Unsupported earnings date provider: ${provider}`);
}
