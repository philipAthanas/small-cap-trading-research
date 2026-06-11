import fs from "fs/promises";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

import { config } from "../config.js";
import { addTradingDays } from "../analysis/calendar/usMarketCalendar.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectRoot = path.resolve(__dirname, "../..");

function buildRunId() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    return `${config.research.researchPeriod}_${timestamp}`;
}

function buildResearchRunDir(runId) {
    return path.join(
        projectRoot,
        config.storage.researchRunsRoot,
        config.research.researchPeriod,
        runId,
    );
}

function buildMeasurementCutoffDate() {
    if (!config.research.earningsWindowEnd) {
        return config.research.measurementCutoffDate ?? null;
    }

    return addTradingDays(config.research.earningsWindowEnd, 20);
}

function buildRunManifest() {
    const measurementCutoffDate = buildMeasurementCutoffDate();

    return {
        runId: buildRunId(),

        researchPeriod: config.research.researchPeriod,
        periodStart: config.research.periodStart,
        periodEnd: config.research.periodEnd,

        earningsWindowStart: config.research.earningsWindowStart ?? null,
        earningsWindowEnd: config.research.earningsWindowEnd ?? null,

        dataMode: config.research.dataMode ?? "HISTORICAL_RESEARCH_SNAPSHOT",

        universeSegment: config.research.universeSegment ?? null,
        researchObjective: config.research.researchObjective ?? null,

        screeningDate: config.research.screeningDate ?? null,
        screeningDateMode: config.research.screeningDateMode ?? null,
        screeningDateOffsetTradingDays:
            config.research.screeningDateOffsetTradingDays ?? null,

        measurementCutoffDate,
        measurementCutoffMode: "EARNINGS_WINDOW_END_PLUS_20_US_TRADING_DAYS",

        universeLimit: config.universe?.limit ?? null,
        createdAt: new Date().toISOString(),
        pipelineVersion: "P5_I59",
        notes: "Historical research snapshot. Not a trading simulation.",
    };
}

const filesToArchive = [
    config.universe.outputPath,
    "output/import_raw_screening.json",
    "output/screening.json",
    "output/pre_event_candidate_score.json",
    "output/earnings_date_resolution.json",
    "output/historical_pre_event_price_behavior.json",
    "output/historical_post_event_price_behavior.json",
    "output/pre_post_behavior_preview.json",
    config.excel.outputPath,
];

async function copyOutputFiles(runDir) {
    const copiedFiles = [];
    const missingFiles = [];

    for (const filePath of filesToArchive) {
        const sourcePath = path.join(projectRoot, filePath);
        const targetPath = path.join(runDir, path.basename(filePath));

        try {
            await fs.copyFile(sourcePath, targetPath);
            copiedFiles.push(filePath);
        } catch (error) {
            if (error.code === "ENOENT") {
                missingFiles.push(filePath);
            } else {
                throw error;
            }
        }
    }

    return {
        copiedFiles,
        missingFiles,
    };
}

export async function archiveResearchRun() {
    const manifest = buildRunManifest();
    const runDir = buildResearchRunDir(manifest.runId);

    await fs.mkdir(runDir, { recursive: true });

    const manifestPath = path.join(runDir, "run_manifest.json");

    await fs.writeFile(
        manifestPath,
        JSON.stringify(manifest, null, 2),
        "utf-8",
    );

    const archiveResult = await copyOutputFiles(runDir);

    console.log(`Research Run archiviert: ${runDir}`);
    console.log(`Manifest geschrieben: ${manifestPath}`);
    console.log(`Dateien kopiert: ${archiveResult.copiedFiles.length}`);

    if (archiveResult.missingFiles.length > 0) {
        console.warn(
            `Fehlende Output-Dateien: ${archiveResult.missingFiles.join(", ")}`,
        );
    }

    return {
        runDir,
        manifestPath,
        manifest,
        ...archiveResult,
    };
}

const isDirectRun = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
    archiveResearchRun().catch((error) => {
        console.error("Fehler beim Archivieren des Research Runs:", error);
        process.exit(1);
    });
}
