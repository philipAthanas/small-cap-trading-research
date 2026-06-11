import { DuckDBInstance } from "@duckdb/node-api";
import { config } from "../config.js";

const DATABASE_PATH = config.storage.databasePath;

const TABLES = [
    {
        tableName: "universe_candidates",
        keyColumns: ["run_id", "ticker"],
    },
    {
        tableName: "import_raw_screening",
        keyColumns: ["run_id", "screening_id"],
    },
    {
        tableName: "screening",
        keyColumns: ["run_id", "screening_id"],
    },
    {
        tableName: "pre_event_candidate_score",
        keyColumns: ["run_id", "analysis_id"],
    },
    {
        tableName: "earnings_date_resolution",
        keyColumns: ["run_id", "analysis_id"],
    },
    {
        tableName: "pre_event_behavior",
        keyColumns: ["run_id", "analysis_id"],
    },
    {
        tableName: "post_event_behavior",
        keyColumns: ["run_id", "analysis_id"],
    },
    {
        tableName: "pre_post_combined",
        keyColumns: ["run_id", "analysis_id"],
    },
];

function quoteIdentifier(identifier) {
    return `"${identifier.replaceAll('"', '""')}"`;
}

async function queryRows(connection, sql) {
    const result = await connection.runAndReadAll(sql);
    return result.getRows();
}

async function printRunCounts(connection) {
    console.log("");
    console.log("=== Research Runs ===");

    const rows = await queryRows(
        connection,
        `
        SELECT
            run_id,
            research_period,
            created_at,
            pipeline_version
        FROM research_runs
        ORDER BY run_id;
        `,
    );

    for (const row of rows) {
        console.log(
            `run_id=${row[0]} | research_period=${row[1]} | created_at=${row[2]} | pipeline_version=${row[3]}`,
        );
    }

    console.log(`Research Runs total: ${rows.length}`);
}

async function printTableCountsByRun(connection) {
    console.log("");
    console.log("=== Row Counts by Table and Run ===");

    for (const table of TABLES) {
        const rows = await queryRows(
            connection,
            `
            SELECT
                run_id,
                COUNT(*) AS row_count
            FROM ${quoteIdentifier(table.tableName)}
            GROUP BY run_id
            ORDER BY run_id;
            `,
        );

        console.log("");
        console.log(table.tableName);

        for (const row of rows) {
            console.log(`  ${row[0]}: ${row[1]}`);
        }
    }
}

async function printMissingTechnicalFields(connection) {
    console.log("");
    console.log("=== Missing Technical Fields ===");

    for (const table of TABLES) {
        const rows = await queryRows(
            connection,
            `
            SELECT COUNT(*) AS missing_count
            FROM ${quoteIdentifier(table.tableName)}
            WHERE
                run_id IS NULL
                OR research_period IS NULL
                OR source_file IS NULL
                OR imported_at IS NULL;
            `,
        );

        console.log(`${table.tableName}: ${rows[0][0]}`);
    }
}

async function printDuplicateKeys(connection) {
    console.log("");
    console.log("=== Duplicate Keys ===");

    for (const table of TABLES) {
        const groupByColumns = table.keyColumns.map(quoteIdentifier).join(", ");

        const rows = await queryRows(
            connection,
            `
            SELECT COUNT(*) AS duplicate_group_count
            FROM (
                SELECT
                    ${groupByColumns},
                    COUNT(*) AS row_count
                FROM ${quoteIdentifier(table.tableName)}
                GROUP BY ${groupByColumns}
                HAVING COUNT(*) > 1
            ) duplicates;
            `,
        );

        console.log(
            `${table.tableName} (${table.keyColumns.join(" + ")}): ${
                rows[0][0]
            }`,
        );
    }
}

async function printCrossStageRunCoverage(connection) {
    console.log("");
    console.log("=== Cross-Stage Run Coverage ===");

    const rows = await queryRows(
        connection,
        `
        WITH
            universe_counts AS (
                SELECT run_id, COUNT(*) AS universe_rows
                FROM universe_candidates
                GROUP BY run_id
            ),
            screening_counts AS (
                SELECT run_id, COUNT(*) AS screening_rows
                FROM screening
                GROUP BY run_id
            ),
            score_counts AS (
                SELECT run_id, COUNT(*) AS score_rows
                FROM pre_event_candidate_score
                GROUP BY run_id
            ),
            earnings_counts AS (
                SELECT run_id, COUNT(*) AS earnings_resolution_rows
                FROM earnings_date_resolution
                GROUP BY run_id
            ),
            pre_counts AS (
                SELECT run_id, COUNT(*) AS pre_behavior_rows
                FROM pre_event_behavior
                GROUP BY run_id
            ),
            post_counts AS (
                SELECT run_id, COUNT(*) AS post_behavior_rows
                FROM post_event_behavior
                GROUP BY run_id
            ),
            combined_counts AS (
                SELECT run_id, COUNT(*) AS combined_rows
                FROM pre_post_combined
                GROUP BY run_id
            )
        SELECT
            rr.run_id,
            COALESCE(u.universe_rows, 0) AS universe_rows,
            COALESCE(s.screening_rows, 0) AS screening_rows,
            COALESCE(sc.score_rows, 0) AS score_rows,
            COALESCE(e.earnings_resolution_rows, 0) AS earnings_resolution_rows,
            COALESCE(pre.pre_behavior_rows, 0) AS pre_behavior_rows,
            COALESCE(post.post_behavior_rows, 0) AS post_behavior_rows,
            COALESCE(c.combined_rows, 0) AS combined_rows
        FROM research_runs rr
        LEFT JOIN universe_counts u
            ON rr.run_id = u.run_id
        LEFT JOIN screening_counts s
            ON rr.run_id = s.run_id
        LEFT JOIN score_counts sc
            ON rr.run_id = sc.run_id
        LEFT JOIN earnings_counts e
            ON rr.run_id = e.run_id
        LEFT JOIN pre_counts pre
            ON rr.run_id = pre.run_id
        LEFT JOIN post_counts post
            ON rr.run_id = post.run_id
        LEFT JOIN combined_counts c
            ON rr.run_id = c.run_id
        ORDER BY rr.run_id;
        `,
    );

    for (const row of rows) {
        console.log(
            [
                `run_id=${row[0]}`,
                `universe=${row[1]}`,
                `screening=${row[2]}`,
                `score=${row[3]}`,
                `earnings_resolution=${row[4]}`,
                `pre=${row[5]}`,
                `post=${row[6]}`,
                `combined=${row[7]}`,
            ].join(" | "),
        );
    }
}
async function main() {
    const instance = await DuckDBInstance.create(DATABASE_PATH);
    const connection = await instance.connect();

    await printRunCounts(connection);
    await printTableCountsByRun(connection);
    await printMissingTechnicalFields(connection);
    await printDuplicateKeys(connection);
    await printCrossStageRunCoverage(connection);

    connection.closeSync();
    instance.closeSync();

    console.log("");
    console.log("DuckDB Import-Validierung abgeschlossen.");
}

main().catch((error) => {
    console.error("DuckDB import validation failed:");
    console.error(error);
    process.exit(1);
});
