import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));

import { execFile } from 'node:child_process';
import {
  appendSnapshot,
  captureProcessSnapshot,
  createDriverOutputCapture,
  normalizeProcessSnapshot,
} from './desktop-ui-diagnostics.mjs';

describe('desktop UI session diagnostics', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('retains only allowlisted driver events and redacts paths, credentials and learner content', () => {
    const capture = createDriverOutputCapture();
    capture.append(
      Buffer.from(
        'server started C:\\Users\\Private\\profile token=secret learner note\n' +
          "session not created: DevToolsActivePort file doesn't exist\n",
      ),
    );

    expect(capture.result()).toEqual({
      bytesCaptured: 125,
      truncated: false,
      messages: ['devtools-port-missing', 'ready', 'session-error'],
    });
    expect(JSON.stringify(capture.result())).not.toMatch(/Private|secret|learner|profile/);
  });

  it('bounds captured driver bytes and marks truncated output', () => {
    const capture = createDriverOutputCapture(14);
    capture.append(Buffer.from('server started secret'));
    capture.append(Buffer.from('more secret'));

    expect(capture.result()).toEqual({
      bytesCaptured: 14,
      truncated: true,
      messages: ['ready'],
    });
  });

  it('reports a missing process as unavailable without executing a process query', async () => {
    expect(await captureProcessSnapshot(undefined, 'C:\\private\\caseforge.exe')).toEqual({
      status: 'unavailable',
    });
    expect(execFile).not.toHaveBeenCalled();
  });

  it('marks an exited driver process unavailable rather than an empty process tree', () => {
    expect(normalizeProcessSnapshot({ status: 'unavailable' })).toEqual({ status: 'unavailable' });
  });

  it('does not wait synchronously for the process query', async () => {
    let finishQuery;
    execFile.mockImplementation((_file, _args, _options, callback) => {
      finishQuery = callback;
    });

    const snapshot = captureProcessSnapshot(123, 'C:\\private\\caseforge.exe');
    expect(finishQuery).toBeTypeOf('function');
    finishQuery(null, '{"applicationCount":1}', '');
    expect(await snapshot).toMatchObject({ status: 'observed', applicationCount: 1 });
  });

  it('reports absent descendants without exposing unrelated process fields', async () => {
    execFile.mockImplementation((_file, _args, _options, callback) =>
      callback(
        null,
        JSON.stringify({
          applicationCount: 0,
          matchingApplicationCount: 0,
          webviewCount: 0,
          edgeDriverCount: 0,
          debuggingPortArgument: null,
          profileArgument: null,
          devToolsActivePortFile: null,
          commandLine: 'C:\\private\\profile password=secret',
        }),
        '',
      ),
    );
    const snapshot = await captureProcessSnapshot(123, 'C:\\private\\caseforge.exe');

    expect(snapshot).toEqual({
      status: 'observed',
      applicationCount: 0,
      matchingApplicationCount: 0,
      webviewCount: 0,
      edgeDriverCount: 0,
      debuggingPortArgument: 'unknown',
      profileArgument: 'unknown',
      devToolsActivePortFile: 'unknown',
      debuggingPortListener: 'unknown',
    });
    expect(JSON.stringify(snapshot)).not.toMatch(/private|password|secret/);
  });

  it('marks a failed process query unavailable without leaking the error', async () => {
    execFile.mockImplementation(() => {
      throw new Error('C:\\private\\password=secret');
    });
    expect(await captureProcessSnapshot(123, 'C:\\private\\caseforge.exe')).toEqual({
      status: 'unavailable',
    });
  });

  it('preserves observed debugger and profile availability without arbitrary fields', () => {
    expect(
      normalizeProcessSnapshot({
        applicationCount: 1,
        matchingApplicationCount: 1,
        webviewCount: 2,
        edgeDriverCount: 1,
        debuggingPortArgument: true,
        profileArgument: true,
        devToolsActivePortFile: false,
        debuggingPortListener: true,
        path: 'C:\\private',
      }),
    ).toEqual({
      status: 'observed',
      applicationCount: 1,
      matchingApplicationCount: 1,
      webviewCount: 2,
      edgeDriverCount: 1,
      debuggingPortArgument: 'yes',
      profileArgument: 'yes',
      devToolsActivePortFile: 'no',
      debuggingPortListener: 'yes',
    });
  });

  it('does not represent malformed process counts as zero observed processes', () => {
    const snapshot = normalizeProcessSnapshot({ applicationCount: 'invalid' });
    expect(snapshot.applicationCount).toBeNull();
    expect(snapshot.webviewCount).toBeNull();
    expect(snapshot.debuggingPortListener).toBe('unknown');
  });

  it('limits process snapshots to 32 entries', () => {
    const snapshots = [];
    for (let index = 0; index < 32; index += 1) {
      expect(appendSnapshot(snapshots, { status: 'unavailable' })).toBe(true);
    }
    expect(appendSnapshot(snapshots, { status: 'observed' })).toBe(false);
    expect(snapshots).toHaveLength(32);
  });
});
