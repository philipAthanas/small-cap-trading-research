import fs from "fs/promises";
import path from "path";
import { config } from "../config.js";

function nowMs() {
    return Date.now();
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function getPipelineStepName() {
    return process.env.PIPELINE_STEP_NAME || "UNKNOWN_PIPELINE_STEP";
}

function getCurrentScriptName() {
    if (!process.argv?.[1]) {
        return "UNKNOWN_SCRIPT";
    }

    return path.normalize(process.argv[1]);
}

function getProviderConfig(providerName) {
    const providerConfig = config.apiGovernance?.providers?.[providerName];

    if (!providerConfig) {
        throw new Error(`API provider not configured: ${providerName}`);
    }

    const activePlanName = providerConfig.activePlan;
    const activePlan = providerConfig.plans?.[activePlanName];

    if (!activePlan) {
        throw new Error(
            `Active API plan not configured for provider ${providerName}: ${activePlanName}`,
        );
    }

    return {
        providerConfig,
        activePlanName,
        activePlan,
    };
}

async function ensureStateDirectory(statePath) {
    const directory = path.dirname(statePath);
    await fs.mkdir(directory, { recursive: true });
}

async function readState(statePath) {
    try {
        const raw = await fs.readFile(statePath, "utf8");
        return JSON.parse(raw);
    } catch (error) {
        if (error.code === "ENOENT") {
            return {};
        }

        throw error;
    }
}

async function writeState(statePath, state) {
    await ensureStateDirectory(statePath);
    await fs.writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
}

function createEmptyProviderState(currentTimeMs) {
    return {
        windowStartedAtMs: currentTimeMs,
        requestCountInWindow: 0,
        totalRequests: 0,
        waits: 0,
        requestsByStep: {},
        requestsByScript: {},
    };
}

function isWindowExpired(providerState, currentTimeMs) {
    const elapsedMs = currentTimeMs - providerState.windowStartedAtMs;
    return elapsedMs >= 60_000;
}

function resetWindow(providerState, currentTimeMs) {
    return {
        ...providerState,
        windowStartedAtMs: currentTimeMs,
        requestCountInWindow: 0,
    };
}

async function waitUntilNextWindow(
    providerName,
    providerState,
    statePath,
    state,
) {
    const currentTimeMs = nowMs();
    const elapsedMs = currentTimeMs - providerState.windowStartedAtMs;
    const waitMs = Math.max(60_000 - elapsedMs + 1_000, 1_000);

    console.log(
        `[API Governor] ${providerName}: safe minute limit reached. Waiting ${Math.ceil(
            waitMs / 1000,
        )}s...`,
    );

    await sleep(waitMs);

    const afterWaitMs = nowMs();

    const updatedProviderState = {
        ...providerState,
        windowStartedAtMs: afterWaitMs,
        requestCountInWindow: 0,
        waits: (providerState.waits || 0) + 1,
    };

    state.providers[providerName] = updatedProviderState;
    await writeState(statePath, state);

    return updatedProviderState;
}

async function reserveRequestSlot(providerName) {
    if (!config.apiGovernance?.enabled) {
        return;
    }

    const statePath = config.apiGovernance.statePath;
    const { activePlan, activePlanName } = getProviderConfig(providerName);

    const safeLimit = activePlan.safeRequestsPerMinute;

    if (!safeLimit || safeLimit <= 0) {
        throw new Error(
            `Invalid safeRequestsPerMinute for provider ${providerName}, plan ${activePlanName}`,
        );
    }

    let state = await readState(statePath);

    if (!state.providers) {
        state.providers = {};
    }

    const currentTimeMs = nowMs();

    let providerState =
        state.providers[providerName] ||
        createEmptyProviderState(currentTimeMs);

    if (isWindowExpired(providerState, currentTimeMs)) {
        providerState = resetWindow(providerState, currentTimeMs);
    }

    if (providerState.requestCountInWindow >= safeLimit) {
        providerState = await waitUntilNextWindow(
            providerName,
            providerState,
            statePath,
            state,
        );
    }

    const stepName = getPipelineStepName();
    const scriptName = getCurrentScriptName();

    providerState.requestCountInWindow =
        (providerState.requestCountInWindow || 0) + 1;

    providerState.totalRequests = (providerState.totalRequests || 0) + 1;

    providerState.requestsByStep[stepName] =
        (providerState.requestsByStep[stepName] || 0) + 1;

    if (!providerState.requestsByScript) {
        providerState.requestsByScript = {};
    }

    providerState.requestsByScript[scriptName] =
        (providerState.requestsByScript[scriptName] || 0) + 1;

    state.providers[providerName] = providerState;

    await writeState(statePath, state);
}

export async function governedFetch(providerName, url, options = {}) {
    await reserveRequestSlot(providerName);

    const response = await fetch(url, options);

    return response;
}
