import { DuckDBInstance } from "@duckdb/node-api";
import fs from "fs/promises";
import path from "path";
import { config } from "../config.js";

const DATABASE_PATH = config.storage.databasePath;

async function main() {
    await fs.mkdir(path.dirname(DATABASE_PATH), { recursive: true });

    const instance = await DuckDBInstance.create(DATABASE_PATH);
    const connection = await instance.connect();

    const result = await connection.runAndReadAll(`
        SELECT
            'DuckDB connection OK' AS status,
            1 + 1 AS test_value;
    `);

    console.log(result.getRows());

    connection.closeSync();
    instance.closeSync();
}

main().catch((error) => {
    console.error("DuckDB connection test failed:");
    console.error(error);
    process.exit(1);
});
