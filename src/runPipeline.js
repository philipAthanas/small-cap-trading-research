/**
 * runPipeline.js
 *
 * Führt die aktuelle Node-only Pipeline vollständig aus:
 * 1. fetchScreeningData.js
 * 2. buildScreening.js
 * 3. buildCandidateScore.js
 * 4. writeWorkbook.js
 */

import { spawn } from "node:child_process";

const pipelineSteps = [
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
    console.log("Pipeline erfolgreich abgeschlossen.");
    console.log("========================================");
}

main().catch((error) => {
    console.error("");
    console.error("Pipeline abgebrochen:");
    console.error(error.message);
    process.exit(1);
});
