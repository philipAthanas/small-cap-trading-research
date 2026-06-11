import { DuckDBInstance } from "@duckdb/node-api";
import fs from "fs/promises";
import path from "path";
import { config } from "../config.js";

const DATABASE_PATH = config.storage.databasePath;
const RESEARCH_RUNS_ROOT = config.storage.researchRunsRoot;

// const DATABASE_PATH = "data/research.duckdb";
// const DATABASE_PATH = "data/research_mid_caps.duckdb";
// const RESEARCH_RUNS_ROOT = "data/research_runs";
// const RESEARCH_RUNS_ROOT = "data/research_runs_mid_caps";

const MANIFEST_FILE = "run_manifest.json";
const FORCE_IMPORT = process.argv.includes("--force");

if (FORCE_IMPORT) {
    console.log("Force-Modus aktiv: vorhandene Runs werden neu importiert.");
}

const STAGE_FILES = [
    {
        tableName: "universe_candidates",
        fileName: "universe_candidates.json",
        dataPath: "data",
    },
    {
        tableName: "import_raw_screening",
        fileName: "import_raw_screening.json",
        dataPath: "data",
    },
    {
        tableName: "screening",
        fileName: "screening.json",
        dataPath: "data",
    },
    {
        tableName: "pre_event_candidate_score",
        fileName: "pre_event_candidate_score.json",
        dataPath: "data",
    },
    {
        tableName: "earnings_date_resolution",
        fileName: "earnings_date_resolution.json",
        dataPath: "data",
    },
    {
        tableName: "pre_event_behavior",
        fileName: "historical_pre_event_price_behavior.json",
        dataPath: "data",
    },
    {
        tableName: "post_event_behavior",
        fileName: "historical_post_event_price_behavior.json",
        dataPath: "data",
    },
    {
        tableName: "pre_post_combined",
        fileName: "pre_post_behavior_preview.json",
        dataPath: "data",
    },
];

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

function getRowsFromStageJson(stageJson, stageFile) {
    if (stageFile.dataPath === "data") {
        if (!Array.isArray(stageJson.data)) {
            throw new Error(`${stageFile.fileName} has no data array.`);
        }

        return stageJson.data;
    }

    throw new Error(`Unsupported dataPath: ${stageFile.dataPath}`);
}

async function importStageFile({
    connection,
    runFolder,
    manifest,
    stageFile,
    force = false,
}) {
    const stagePath = path.join(runFolder, stageFile.fileName);
    const stageJson = JSON.parse(await fs.readFile(stagePath, "utf8"));

    const rows = getRowsFromStageJson(stageJson, stageFile);
    const importedAt = new Date().toISOString();

    const columnDefinitions = buildColumnDefinitions(rows);

    await createTableIfMissing(
        connection,
        stageFile.tableName,
        columnDefinitions,
    );

    await addMissingColumns(connection, stageFile.tableName, columnDefinitions);

    if (force) {
        await connection.run(
            `
        DELETE FROM ${quoteIdentifier(stageFile.tableName)}
        WHERE run_id = ? AND source_file = ?;
        `,
            [manifest.runId, stageFile.fileName],
        );
    }

    const insertSql = buildInsertSql(stageFile.tableName, columnDefinitions);

    for (const row of rows) {
        const values = buildRowValues({
            row,
            columnDefinitions,
            manifest,
            importedAt,
            sourceFile: stageFile.fileName,
        });

        await connection.run(insertSql, values);
    }

    const countResult = await connection.runAndReadAll(
        `
        SELECT COUNT(*) AS row_count
        FROM ${quoteIdentifier(stageFile.tableName)}
        WHERE run_id = ? AND source_file = ?;
        `,
        [manifest.runId, stageFile.fileName],
    );

    const rowCount = countResult.getRows()[0][0];

    console.log(
        `${stageFile.tableName} importiert: ${rowCount} Zeilen aus ${stageFile.fileName}`,
    );
}

async function importResearchRunManifest({
    connection,
    manifest,
    force = false,
}) {
    const tableName = "research_runs";
    const importedAt = new Date().toISOString();

    const row = {
        ...manifest,
    };

    const columnDefinitions = buildColumnDefinitions([row]);

    await createTableIfMissing(connection, tableName, columnDefinitions);
    await addMissingColumns(connection, tableName, columnDefinitions);

    if (force) {
        await connection.run(
            `
        DELETE FROM ${quoteIdentifier(tableName)}
        WHERE run_id = ?;
        `,
            [manifest.runId],
        );
    }

    const insertSql = buildInsertSql(tableName, columnDefinitions);

    const values = buildRowValues({
        row,
        columnDefinitions,
        manifest,
        importedAt,
        sourceFile: MANIFEST_FILE,
    });

    await connection.run(insertSql, values);

    console.log(`research_runs importiert: 1 Zeile aus ${MANIFEST_FILE}`);
}

async function findResearchRunFolders(rootPath) {
    const researchPeriodEntries = await fs.readdir(rootPath, {
        withFileTypes: true,
    });

    const runFolders = [];

    for (const periodEntry of researchPeriodEntries) {
        if (!periodEntry.isDirectory()) {
            continue;
        }

        const periodPath = path.join(rootPath, periodEntry.name);

        const runEntries = await fs.readdir(periodPath, {
            withFileTypes: true,
        });

        for (const runEntry of runEntries) {
            if (!runEntry.isDirectory()) {
                continue;
            }

            const runPath = path.join(periodPath, runEntry.name);
            const manifestPath = path.join(runPath, MANIFEST_FILE);

            try {
                await fs.access(manifestPath);
                runFolders.push(runPath);
            } catch {
                console.warn(
                    `Überspringe Ordner ohne ${MANIFEST_FILE}: ${runPath}`,
                );
            }
        }
    }

    return runFolders.sort();
}

async function importResearchRunFolder({ connection, runFolder }) {
    const manifestPath = path.join(runFolder, MANIFEST_FILE);
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));

    const alreadyImported = await researchRunExists(connection, manifest.runId);

    if (alreadyImported && !FORCE_IMPORT) {
        console.log(
            `Überspringe bereits importierten Research Run: ${manifest.runId}`,
        );

        return {
            status: "SKIPPED",
            runId: manifest.runId,
        };
    }

    console.log("");
    console.log(`Importiere Research Run: ${manifest.runId}`);

    for (const stageFile of STAGE_FILES) {
        await importStageFile({
            connection,
            runFolder,
            manifest,
            stageFile,
            force: FORCE_IMPORT,
        });
    }

    await importResearchRunManifest({
        connection,
        manifest,
        force: FORCE_IMPORT,
    });

    console.log(`Research Run abgeschlossen: ${manifest.runId}`);

    return {
        status: "IMPORTED",
        runId: manifest.runId,
    };
}

async function researchRunExists(connection, runId) {
    const exists = await tableExists(connection, "research_runs");

    if (!exists) {
        return false;
    }

    const result = await connection.runAndReadAll(
        `
        SELECT COUNT(*) AS run_count
        FROM research_runs
        WHERE run_id = ?;
        `,
        [runId],
    );

    return Number(result.getRows()[0][0]) > 0;
}

async function main() {
    console.log("Starte DuckDB Research Run Import...");
    await fs.mkdir(path.dirname(DATABASE_PATH), { recursive: true });

    const runFolders = await findResearchRunFolders(RESEARCH_RUNS_ROOT);

    if (runFolders.length === 0) {
        throw new Error(
            `Keine Research Runs gefunden unter ${RESEARCH_RUNS_ROOT}`,
        );
    }

    console.log(`Gefundene Research Runs: ${runFolders.length}`);

    const instance = await DuckDBInstance.create(DATABASE_PATH);
    const connection = await instance.connect();

    let importedCount = 0;
    let skippedCount = 0;

    for (const runFolder of runFolders) {
        const result = await importResearchRunFolder({
            connection,
            runFolder,
        });

        if (result.status === "IMPORTED") {
            importedCount += 1;
        }

        if (result.status === "SKIPPED") {
            skippedCount += 1;
        }
    }

    connection.closeSync();
    instance.closeSync();

    console.log("");
    console.log("Alle Research Runs importiert.");

    console.log(`Imported: ${importedCount}`);
    console.log(`Skipped: ${skippedCount}`);
}

main().catch((error) => {
    console.error("Research Run import failed:");
    console.error(error);
    process.exit(1);
});
