import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForDriver } from './desktop-ui-readiness.mjs';

const endpoint = 'http://127.0.0.1:4444/';
const ready = { ok: true, status: 200 };

function silentProbe(_url, { signal }) {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

describe('desktop UI driver readiness', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('limits each probe, then retries after a silent status request', async () => {
    const fetchStatus = vi.fn().mockImplementationOnce(silentProbe).mockResolvedValueOnce(ready);
    const waiting = waitForDriver({ endpoint, checkProcess: vi.fn(), fetchStatus, now: Date.now });
    const [url, { signal }] = fetchStatus.mock.calls[0];

    expect(String(url)).toBe('http://127.0.0.1:4444/status');
    expect(signal).toBeInstanceOf(AbortSignal);
    await vi.advanceTimersByTimeAsync(1999);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal.aborted).toBe(true);
    expect(fetchStatus).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(250);

    await expect(waiting).resolves.toBeUndefined();
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cuts the last silent probe short at the overall deadline', async () => {
    const fetchStatus = vi.fn(silentProbe);
    const waiting = waitForDriver({
      endpoint,
      checkProcess: vi.fn(),
      fetchStatus,
      now: Date.now,
      timeoutMs: 2600,
    });
    const rejected = expect(waiting).rejects.toThrow(/did not become ready.*AbortError/);

    await vi.advanceTimersByTimeAsync(2599);
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    const lastSignal = fetchStatus.mock.calls[1][1].signal;
    expect(lastSignal.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await rejected;
    expect(lastSignal.aborted).toBe(true);
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not sleep past the deadline after an unsuccessful response', async () => {
    const fetchStatus = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const waiting = waitForDriver({
      endpoint,
      checkProcess: vi.fn(),
      fetchStatus,
      now: Date.now,
      timeoutMs: 300,
    });
    const rejected = expect(waiting).rejects.toThrow(/status returned HTTP 503/);

    await vi.advanceTimersByTimeAsync(300);
    await rejected;
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('propagates an observed process exit instead of accepting a ready response', async () => {
    const failure = new Error('tauri-driver exited before becoming ready (code 1).');
    let exited = false;
    const checkProcess = () => {
      if (exited) throw failure;
    };
    const fetchStatus = vi.fn(() => {
      exited = true;
      return Promise.resolve(ready);
    });

    await expect(
      waitForDriver({ endpoint, checkProcess, fetchStatus, now: Date.now }),
    ).rejects.toBe(failure);
    expect(fetchStatus).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
