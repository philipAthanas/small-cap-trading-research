import { DuckDBInstance } from "@duckdb/node-api";
import { config } from "../config.js";

const DATABASE_PATH = config.storage.databasePath;

const TABLES = [
    "research_runs",
    "universe_candidates",
    "import_raw_screening",
    "screening",
    "pre_event_candidate_score",
    "earnings_date_resolution",
    "pre_event_behavior",
    "post_event_behavior",
    "pre_post_combined",
];

function quoteIdentifier(identifier) {
    return `"${identifier.replaceAll('"', '""')}"`;
}

async function main() {
    const instance = await DuckDBInstance.create(DATABASE_PATH);
    const connection = await instance.connect();

    for (const tableName of TABLES) {
        const result = await connection.runAndReadAll(`
            SELECT COUNT(*) AS row_count
            FROM ${quoteIdentifier(tableName)};
        `);

        console.log(`${tableName}: ${result.getRows()[0][0]}`);
    }

    connection.closeSync();
    instance.closeSync();
}

main().catch((error) => {
    console.error("DuckDB count check failed:");
    console.error(error);
    process.exit(1);
});
