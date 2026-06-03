// src/analysis/prePostAnalysis/buildPrePostBehaviorAnalysisPreview.js

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, "../../../");

const INPUT_CANDIDATE_SCORE_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "pre_event_candidate_score.json",
);

const INPUT_PRE_BEHAVIOR_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "historical_pre_event_price_behavior.json",
);

const INPUT_POST_BEHAVIOR_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "historical_post_event_price_behavior.json",
);

const OUTPUT_PATH = path.join(
    PROJECT_ROOT,
    "output",
    "pre_post_behavior_preview.json",
);

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function buildMapByAnalysisId(rows) {
    return new Map(rows.map((row) => [row.analysisId, row]));
}

function buildBehaviorPreviewRow(candidate, preBehavior, postBehavior) {
    return {
        analysisId: candidate.analysisId ?? null,
        screeningId: candidate.screeningId ?? null,
        ticker: candidate.ticker ?? null,
        company: candidate.company ?? null,
        sector: candidate.sector ?? null,
        industry: candidate.industry ?? null,
        screeningDate: candidate.screeningDate ?? null,
        researchPeriod: candidate.researchPeriod ?? null,

        resolvedEarningsDate:
            preBehavior?.resolvedEarningsDate ??
            postBehavior?.resolvedEarningsDate ??
            null,
        earningsTime:
            preBehavior?.earningsTime ??
            postBehavior?.earningsTime ??
            "UNKNOWN",

        normalizedScore: candidate.normalizedScore ?? null,

        returnDMinus20FromD20Pct: preBehavior?.returnDMinus20FromD20Pct ?? null,
        returnDMinus15FromD20Pct: preBehavior?.returnDMinus15FromD20Pct ?? null,
        returnDMinus10FromD20Pct: preBehavior?.returnDMinus10FromD20Pct ?? null,
        returnDMinus7FromD20Pct: preBehavior?.returnDMinus7FromD20Pct ?? null,
        returnDMinus5FromD20Pct: preBehavior?.returnDMinus5FromD20Pct ?? null,
        returnDMinus4FromD20Pct: preBehavior?.returnDMinus4FromD20Pct ?? null,
        returnDMinus3FromD20Pct: preBehavior?.returnDMinus3FromD20Pct ?? null,
        returnDMinus2FromD20Pct: preBehavior?.returnDMinus2FromD20Pct ?? null,
        returnDMinus1FromD20Pct: preBehavior?.returnDMinus1FromD20Pct ?? null,
        returnD0FromD20Pct: preBehavior?.returnD0FromD20Pct ?? null,

        preEventHighReturnFromD20Pct:
            preBehavior?.preEventHighReturnFromD20Pct ?? null,
        preEventHighDayOffset: preBehavior?.preEventHighDayOffset ?? null,
        preEventLowReturnFromD20Pct:
            preBehavior?.preEventLowReturnFromD20Pct ?? null,
        preEventLowDayOffset: preBehavior?.preEventLowDayOffset ?? null,

        prePriceDataStatus: preBehavior?.priceDataStatus ?? "MISSING",
        prePriceDataQualityFlag:
            preBehavior?.priceDataQualityFlag ?? "MISSING_PRE_BEHAVIOR_ROW",

        returnD0FromD0Pct: postBehavior?.returnD0FromD0Pct ?? null,
        returnDPlus1FromD0Pct: postBehavior?.returnDPlus1FromD0Pct ?? null,
        returnDPlus2FromD0Pct: postBehavior?.returnDPlus2FromD0Pct ?? null,
        returnDPlus3FromD0Pct: postBehavior?.returnDPlus3FromD0Pct ?? null,
        returnDPlus4FromD0Pct: postBehavior?.returnDPlus4FromD0Pct ?? null,
        returnDPlus5FromD0Pct: postBehavior?.returnDPlus5FromD0Pct ?? null,
        returnDPlus7FromD0Pct: postBehavior?.returnDPlus7FromD0Pct ?? null,
        returnDPlus10FromD0Pct: postBehavior?.returnDPlus10FromD0Pct ?? null,
        returnDPlus15FromD0Pct: postBehavior?.returnDPlus15FromD0Pct ?? null,
        returnDPlus20FromD0Pct: postBehavior?.returnDPlus20FromD0Pct ?? null,

        postEventHighReturnFromD0Pct:
            postBehavior?.postEventHighReturnFromD0Pct ?? null,
        postEventHighDayOffset: postBehavior?.postEventHighDayOffset ?? null,
        postEventLowReturnFromD0Pct:
            postBehavior?.postEventLowReturnFromD0Pct ?? null,
        postEventLowDayOffset: postBehavior?.postEventLowDayOffset ?? null,

        postPriceDataStatus: postBehavior?.priceDataStatus ?? "MISSING",
        postPriceDataQualityFlag:
            postBehavior?.priceDataQualityFlag ?? "MISSING_POST_BEHAVIOR_ROW",
    };
}

function buildBehaviorPreview() {
    const candidateScoreJson = readJson(INPUT_CANDIDATE_SCORE_PATH);
    const preBehaviorJson = readJson(INPUT_PRE_BEHAVIOR_PATH);
    const postBehaviorJson = readJson(INPUT_POST_BEHAVIOR_PATH);

    const candidateRows = candidateScoreJson.data ?? [];
    const preBehaviorRows = preBehaviorJson.data ?? [];
    const postBehaviorRows = postBehaviorJson.data ?? [];

    const preBehaviorByAnalysisId = buildMapByAnalysisId(preBehaviorRows);
    const postBehaviorByAnalysisId = buildMapByAnalysisId(postBehaviorRows);

    const previewRows = candidateRows
        .filter((candidate) => candidate.analysisReadiness === "READY")
        .map((candidate) => {
            const preBehavior = preBehaviorByAnalysisId.get(
                candidate.analysisId,
            );

            const postBehavior = postBehaviorByAnalysisId.get(
                candidate.analysisId,
            );

            return {
                candidate,
                preBehavior,
                postBehavior,
            };
        })
        .filter(({ preBehavior, postBehavior }) => {
            return preBehavior && postBehavior;
        })
        .map(({ candidate, preBehavior, postBehavior }) => {
            return buildBehaviorPreviewRow(
                candidate,
                preBehavior,
                postBehavior,
            );
        });

    const output = {
        meta: {
            createdAt: new Date().toISOString(),
            source: "buildBehaviorPreview.js",
            analysisLayer: "Pre_Post_Earnings_Behavior_Analysis_Preview",
            purpose:
                "Join normalizedScore, Sector/Industry and raw Pre/Post Earnings return curves for hypothesis preview. No trading signals, no trend classification, no factor-level explanation.",
            inputCandidateScoreFile: INPUT_CANDIDATE_SCORE_PATH,
            inputPreBehaviorFile: INPUT_PRE_BEHAVIOR_PATH,
            inputPostBehaviorFile: INPUT_POST_BEHAVIOR_PATH,
            rowCountCandidateScore: candidateRows.length,
            rowCountPreBehavior: preBehaviorRows.length,
            rowCountPostBehavior: postBehaviorRows.length,
            rowCountOutput: previewRows.length,
            joinKey: "analysisId",
        },
        data: previewRows,
        diagnostics: {
            countsByPrePriceDataStatus: previewRows.reduce((acc, row) => {
                const key = row.prePriceDataStatus ?? "UNKNOWN";
                acc[key] = (acc[key] ?? 0) + 1;
                return acc;
            }, {}),
            countsByPostPriceDataStatus: previewRows.reduce((acc, row) => {
                const key = row.postPriceDataStatus ?? "UNKNOWN";
                acc[key] = (acc[key] ?? 0) + 1;
                return acc;
            }, {}),
            missingPreBehaviorRows: previewRows.filter(
                (row) => row.prePriceDataStatus === "MISSING",
            ).length,
            missingPostBehaviorRows: previewRows.filter(
                (row) => row.postPriceDataStatus === "MISSING",
            ).length,
        },
    };

    writeJson(OUTPUT_PATH, output);

    console.log("Pre/Post Earnings Behavior Analysis Preview created:");
    console.log(`Candidate Score rows: ${candidateRows.length}`);
    console.log(`Pre Behavior rows: ${preBehaviorRows.length}`);
    console.log(`Post Behavior rows: ${postBehaviorRows.length}`);
    console.log(`Output rows: ${previewRows.length}`);
    console.log(`Output: ${OUTPUT_PATH}`);
}

buildBehaviorPreview();
