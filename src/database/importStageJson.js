import { DuckDBInstance } from "@duckdb/node-api";
import fs from "fs/promises";
import path from "path";

const DATABASE_PATH = "data/research.duckdb";

const RUN_FOLDER =
    "data/research_runs/2026_Q1/2026_Q1_2026-06-03T21-51-58-342Z";

const MANIFEST_PATH = path.join(RUN_FOLDER, "run_manifest.json");

const STAGE_FILE = {
    tableName: "pre_event_candidate_score",
    fileName: "pre_event_candidate_score.json",
};

function toSnakeCase(value) {
    return value
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^a-zA-Z0-9_]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_+|_+$/g, "")
        .toLowerCase();
}

function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function inferDuckDbType(value) {
    if (value === null || value === undefined) {
        return "VARCHAR";
    }

    if (typeof value === "boolean") {
        return "BOOLEAN";
    }

    if (typeof value === "number") {
        if (Number.isInteger(value)) {
            return "BIGINT";
        }

        return "DOUBLE";
    }

    if (Array.isArray(value) || isPlainObject(value)) {
        return "VARCHAR";
    }

    return "VARCHAR";
}

function normalizeValue(value) {
    if (value === undefined) {
        return null;
    }

    if (Array.isArray(value) || isPlainObject(value)) {
        return JSON.stringify(value);
    }

    return value;
}

function quoteIdentifier(identifier) {
    return `"${identifier.replaceAll('"', '""')}"`;
}

async function tableExists(connection, tableName) {
    const result = await connection.runAndReadAll(
        `
        SELECT COUNT(*) AS table_count
        FROM information_schema.tables
        WHERE table_name = ?;
        `,
        [tableName],
    );

    const rows = result.getRows();
    return Number(rows[0][0]) > 0;
}

async function getExistingColumns(connection, tableName) {
    const result = await connection.runAndReadAll(
        `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = ?;
        `,
        [tableName],
    );

    return new Set(result.getRows().map((row) => row[0]));
}

async function createTableIfMissing(connection, tableName, columnDefinitions) {
    const exists = await tableExists(connection, tableName);

    if (exists) {
        return;
    }

    const sql = `
        CREATE TABLE ${quoteIdentifier(tableName)} (
            ${columnDefinitions
                .map(
                    (column) =>
                        `${quoteIdentifier(column.name)} ${column.type}`,
                )
                .join(",\n")}
        );
    `;

    await connection.run(sql);
}

async function addMissingColumns(connection, tableName, columnDefinitions) {
    const existingColumns = await getExistingColumns(connection, tableName);

    for (const column of columnDefinitions) {
        if (existingColumns.has(column.name)) {
            continue;
        }

        await connection.run(
            `
            ALTER TABLE ${quoteIdentifier(tableName)}
            ADD COLUMN ${quoteIdentifier(column.name)} ${column.type};
            `,
        );

        console.log(
            `Spalte ergänzt: ${tableName}.${column.name} (${column.type})`,
        );
    }
}

function buildColumnDefinitions(rows) {
    const columnTypesByName = new Map();

    const technicalColumns = [
        { name: "run_id", type: "VARCHAR" },
        { name: "research_period", type: "VARCHAR" },
        { name: "imported_at", type: "TIMESTAMP" },
        { name: "source_file", type: "VARCHAR" },
    ];

    for (const row of rows) {
        for (const [key, value] of Object.entries(row)) {
            const columnName = toSnakeCase(key);
            const inferredType = inferDuckDbType(value);

            if (!columnTypesByName.has(columnName)) {
                columnTypesByName.set(columnName, inferredType);
                continue;
            }

            const existingType = columnTypesByName.get(columnName);

            if (existingType !== inferredType) {
                columnTypesByName.set(columnName, "VARCHAR");
            }
        }
    }

    const technicalColumnNames = new Set(
        technicalColumns.map((column) => column.name),
    );

    const dataColumns = Array.from(columnTypesByName.entries())
        .filter(([name]) => !technicalColumnNames.has(name))
        .map(([name, type]) => ({ name, type }));

    return [...technicalColumns, ...dataColumns];
}

function buildInsertSql(tableName, columnDefinitions) {
    const columnNames = columnDefinitions.map((column) => column.name);
    const placeholders = columnNames.map(() => "?").join(", ");

    return `
        INSERT INTO ${quoteIdentifier(tableName)}
        (${columnNames.map(quoteIdentifier).join(", ")})
        VALUES (${placeholders});
    `;
}

function buildRowValues({
    row,
    columnDefinitions,
    manifest,
    importedAt,
    sourceFile,
}) {
    const normalizedRow = {};

    for (const [key, value] of Object.entries(row)) {
        normalizedRow[toSnakeCase(key)] = normalizeValue(value);
    }

    return columnDefinitions.map((column) => {
        if (column.name === "run_id") {
            return manifest.runId;
        }

        if (column.name === "research_period") {
            return manifest.researchPeriod;
        }

        if (column.name === "imported_at") {
            return importedAt;
        }

        if (column.name === "source_file") {
            return sourceFile;
        }

        return normalizedRow[column.name] ?? null;
    });
}

async function main() {
    const manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, "utf8"));

    const stagePath = path.join(RUN_FOLDER, STAGE_FILE.fileName);
    const stageJson = JSON.parse(await fs.readFile(stagePath, "utf8"));

    if (!Array.isArray(stageJson.data)) {
        throw new Error(`${STAGE_FILE.fileName} has no data array.`);
    }

    await fs.mkdir(path.dirname(DATABASE_PATH), { recursive: true });

    const instance = await DuckDBInstance.create(DATABASE_PATH);
    const connection = await instance.connect();

    const rows = stageJson.data;
    const importedAt = new Date().toISOString();

    const columnDefinitions = buildColumnDefinitions(rows);

    await createTableIfMissing(
        connection,
        STAGE_FILE.tableName,
        columnDefinitions,
    );

    await addMissingColumns(
        connection,
        STAGE_FILE.tableName,
        columnDefinitions,
    );

    await connection.run(
        `
    DELETE FROM ${quoteIdentifier(STAGE_FILE.tableName)}
    WHERE run_id = ? AND source_file = ?;
    `,
        [manifest.runId, STAGE_FILE.fileName],
    );

    const insertSql = buildInsertSql(STAGE_FILE.tableName, columnDefinitions);

    for (const row of rows) {
        const values = buildRowValues({
            row,
            columnDefinitions,
            manifest,
            importedAt,
            sourceFile: STAGE_FILE.fileName,
        });

        await connection.run(insertSql, values);
    }

    const countResult = await connection.runAndReadAll(
        `
        SELECT COUNT(*) AS row_count
        FROM ${quoteIdentifier(STAGE_FILE.tableName)};
        `,
    );

    const rowCount = countResult.getRows()[0][0];

    console.log(`${STAGE_FILE.tableName} importiert: ${rowCount} Zeilen`);

    connection.closeSync();
    instance.closeSync();
}

main().catch((error) => {
    console.error("Stage JSON import failed:");
    console.error(error);
    process.exit(1);
});
