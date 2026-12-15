// Retries a Gemini call once when Google reports a transient overload
// (500/503 UNAVAILABLE). Quota errors (429) and bad requests are not retried.
export async function withTransientRetry(fn, { delayMs = 1500 } = {}) {
    try {
        return await fn();
    } catch (e) {
        if (e?.status !== 503 && e?.status !== 500) throw e;
        await new Promise((r) => setTimeout(r, delayMs));
        return fn();
    }
}
