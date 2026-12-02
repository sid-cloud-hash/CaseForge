// @vitest-environment node

import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { headlessShellPath, preflightBrowser } from './linux-browser-preflight.mjs';

describe('Linux browser preflight', () => {
  it('locates the pinned headless shell for supported architectures', () => {
    expect(
      headlessShellPath(join('cache', 'chromium-1248', 'chrome-linux64', 'chrome'), '1248', 'x64'),
    ).toBe(
      join(
        'cache',
        'chromium_headless_shell-1248',
        'chrome-headless-shell-linux64',
        'chrome-headless-shell',
      ),
    );
    expect(
      headlessShellPath(
        join('cache', 'chromium-1248', 'chrome-linux64', 'chrome'),
        '1248',
        'arm64',
      ),
    ).toBe(
      join(
        'cache',
        'chromium_headless_shell-1248',
        'chrome-headless-shell-linux-arm64',
        'chrome-headless-shell',
      ),
    );
  });

  it('rejects unsupported, inherited, missing, and malformed architecture values', () => {
    expect(() => headlessShellPath('chrome', '1248', 'unsupported')).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '1248', 'constructor')).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '1248', '__proto__')).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '1248', 'toString')).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '1248', undefined)).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '1248', /** @type {unknown} */ (null))).toThrow(
      'Unsupported',
    );
    expect(() =>
      headlessShellPath('chrome', '1248', /** @type {unknown} */ ({ value: 'x64' })),
    ).toThrow('Unsupported');
  });

  it('rejects missing and malformed revision values', () => {
    expect(() => headlessShellPath('chrome', '', 'x64')).toThrow('Unsupported');
    expect(() => headlessShellPath('chrome', '12a4', 'x64')).toThrow('Unsupported');
  });

  it('checks libraries and launches the discovered executable', async () => {
    const checkAccess = vi.fn().mockResolvedValue(undefined);
    const checkLibraries = vi.fn().mockResolvedValue('libnss3.so => /lib/libnss3.so\n');
    const launch = vi.fn().mockResolvedValue(undefined);
    const result = await preflightBrowser({
      executable: 'shell',
      checkAccess,
      checkLibraries,
      launch,
    });
    expect(result).toContain('libnss3.so');
    expect(checkAccess).toHaveBeenCalledWith('shell');
    expect(checkLibraries).toHaveBeenCalledWith('shell');
    expect(launch).toHaveBeenCalledWith('shell');
  });

  it('reports missing libraries and does not launch', async () => {
    const launch = vi.fn();
    await expect(
      preflightBrowser({
        executable: 'shell',
        checkAccess: vi.fn(),
        checkLibraries: vi.fn().mockResolvedValue('libnss3.so => not found\n'),
        launch,
      }),
    ).rejects.toThrow('libnss3.so => not found');
    expect(launch).not.toHaveBeenCalled();
  });

  it('fails when the shell is missing or library inspection fails', async () => {
    const launch = vi.fn();
    const checkLibraries = vi.fn().mockRejectedValue(new Error('ldd failed'));
    await expect(
      preflightBrowser({
        executable: 'shell',
        checkAccess: vi.fn().mockRejectedValue(new Error('shell missing')),
        checkLibraries,
        launch,
      }),
    ).rejects.toThrow('shell missing');
    expect(checkLibraries).not.toHaveBeenCalled();
    await expect(
      preflightBrowser({
        executable: 'shell',
        checkAccess: vi.fn(),
        checkLibraries,
        launch,
      }),
    ).rejects.toThrow('ldd failed');
    expect(launch).not.toHaveBeenCalled();
  });

  it('fails when Chromium cannot launch after libraries resolve', async () => {
    await expect(
      preflightBrowser({
        executable: 'shell',
        checkAccess: vi.fn(),
        checkLibraries: vi.fn().mockResolvedValue('libnss3.so => /lib/libnss3.so\n'),
        launch: vi.fn().mockRejectedValue(new Error('browser launch failed')),
      }),
    ).rejects.toThrow('browser launch failed');
  });
});
