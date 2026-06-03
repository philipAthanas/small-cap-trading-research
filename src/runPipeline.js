/**
 * runPipeline.js
 *
 * Führt die aktuelle Node-only Research-Pipeline vollständig aus.
 *
 * Aktiver Ablauf:
 * 1. Screening-Rohdaten laden
 * 2. Screening-Status berechnen
 * 3. Pre_Event_Candidate_Score berechnen
 * 4. Earnings Dates für relevante Kandidaten auflösen
 * 5. Pre-Earnings-Kursverhalten messen
 * 6. Post-Earnings-Kursverhalten messen
 * 7. Score/Behavior-Preview erzeugen
 * 8. Excel-Kontrolloberfläche schreiben
 */

import { spawn } from "node:child_process";
import { archiveResearchRun } from "./archive/archiveResearchRun.js";

const pipelineSteps = [
    {
        name: "Build Universe",
        command: "node",
        args: ["src/universe/buildUniverse.js"],
    },
    {
        name: "Fetch Screening Raw Data",
        command: "node",
        args: ["src/screening/fetchScreeningData.js"],
    },
    {
        name: "Build Screening",
        command: "node",
        args: ["src/screening/buildScreening.js"],
    },
    {
        name: "Build Candidate Score",
        command: "node",
        args: ["src/analysis/preEventCandidateScore/buildCandidateScore.js"],
    },
    {
        name: "Resolve Earnings Dates",
        command: "node",
        args: ["src/analysis/earningsDate/buildEarningsDateResolution.js"],
    },
    {
        name: "Build Pre-Earnings Behavior",
        command: "node",
        args: ["src/analysis/preEarnings/buildPreEarningsBehavior.js"],
    },
    {
        name: "Build Post-Earnings Behavior",
        command: "node",
        args: ["src/analysis/postEarnings/buildPostEarningsBehavior.js"],
    },
    {
        name: "Build Pre/Post Behavior Preview",
        command: "node",
        args: ["src/analysis/prePostAnalysis/buildBehaviorPreview.js"],
    },
    {
        name: "Write Excel Workbook",
        command: "node",
        args: ["src/excel/writeWorkbook.js"],
    },
];

function runStep(step) {
    return new Promise((resolve, reject) => {
        console.log("");
        console.log("========================================");
        console.log(`Starte Schritt: ${step.name}`);
        console.log("========================================");

        const childProcess = spawn(step.command, step.args, {
            stdio: "inherit",
            shell: true,
            env: {
                ...process.env,
                PIPELINE_STEP_NAME: step.name,
            },
        });

        childProcess.on("close", (exitCode) => {
            if (exitCode === 0) {
                console.log(`Schritt erfolgreich: ${step.name}`);
                resolve();
                return;
            }

            reject(
                new Error(
                    `Schritt fehlgeschlagen: ${step.name} mit Exit Code ${exitCode}`,
                ),
            );
        });
    });
}

async function main() {
    console.log("Starte Small-Cap Earnings Node Pipeline...");

    for (const step of pipelineSteps) {
        await runStep(step);
    }

    console.log("");
    console.log("========================================");
    console.log("Starte Schritt: Archive Research Run");
    console.log("========================================");

    await archiveResearchRun();

    console.log("Schritt erfolgreich: Archive Research Run");

    console.log("");
    console.log("========================================");
    console.log("Pipeline erfolgreich abgeschlossen.");
    console.log("========================================");
}

main().catch((error) => {
    console.error("");
    console.error("Pipeline abgebrochen:");
    console.error(error.message);
    process.exit(1);
});
