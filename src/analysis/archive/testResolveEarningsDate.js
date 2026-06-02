import { resolveEarningsDate } from "../earningsDate/resolveEarningsDate.js";

async function main() {
    const result = await resolveEarningsDate({
        ticker: "TALK",
        company: "Talkspace, Inc.",
        referenceDate: "2026-05-01",
    });

    console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
