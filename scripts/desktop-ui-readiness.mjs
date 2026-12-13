/** Poll the local driver with one overall deadline and a shorter limit on each request. */
export async function waitForDriver({
  endpoint,
  checkProcess,
  fetchStatus = globalThis.fetch,
  now = () => performance.now(),
  timeoutMs = 30_000,
  probeTimeoutMs = 2000,
  pollIntervalMs = 250,
}) {
  const statusUrl = new URL('status', endpoint);
  const deadline = now() + timeoutMs;
  let lastError;

  for (;;) {
    checkProcess();
    const remaining = deadline - now();
    if (remaining <= 0) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(probeTimeoutMs, remaining));
    let ready = false;
    try {
      const response = await fetchStatus(statusUrl, { signal: controller.signal });
      if (response.ok) {
        ready = true;
      } else {
        lastError = new Error(`tauri-driver status returned HTTP ${response.status}.`);
      }
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }

    checkProcess();
    const timeLeft = deadline - now();
    if (timeLeft <= 0) break;
    if (ready) return;

    await new Promise((resolve) => setTimeout(resolve, Math.min(pollIntervalMs, timeLeft)));
  }

  const failure = 'tauri-driver did not become ready';
  if (!lastError) throw new Error(`${failure}: status was not received in time`);
  throw new Error(`${failure}: ${String(lastError)}`, { cause: lastError });
}
