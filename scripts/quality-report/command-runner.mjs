import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { errorText } from './commands.mjs';
import {
  defaultCommandTimeoutMs,
  processTreeCloseGraceMs,
  processTreeTerminationTimeoutMs,
} from './constants.mjs';
import {
  collectAliveWindowsProcessIdentities,
  probeWindowsDescendantProcesses,
  terminateProcessTree,
  terminateWindowsDescendantProcesses,
  windowsProcessIdentityKey,
} from './process-tree.mjs';

export function createCommandRunner(projectDirectory, platform = process.platform) {
  return (entry) => {
    let executable = entry.executable;
    let args = entry.args;
    const timeoutMs =
      Number.isSafeInteger(entry.timeoutMs) && entry.timeoutMs > 0
        ? entry.timeoutMs
        : defaultCommandTimeoutMs;

    if (platform === 'win32' && entry.executable === 'npm') {
      if (!process.env.npm_execpath) {
        return Promise.reject(
          Object.assign(new Error('Run the quality report through `npm run quality:report`.'), {
            code: 'ENOENT',
          }),
        );
      }
      executable = process.execPath;
      args = [process.env.npm_execpath, ...entry.args];
    } else if (platform === 'win32' && entry.executable === 'npx') {
      executable = process.execPath;
      args = [
        resolve(projectDirectory, 'node_modules', 'playwright', 'cli.js'),
        ...entry.args.slice(1),
      ];
    }

    return new Promise((resolveExecution) => {
      const startedAt = Date.now();
      const child = spawn(executable, args, {
        cwd: projectDirectory,
        env: { ...process.env, ...entry.env },
        detached: platform !== 'win32',
        shell: false,
        windowsHide: true,
      });
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let orphanedProcessTree = false;
      let terminationError = null;
      let cleanupAttempted = false;
      let cleanupVerified = false;
      let termination;
      let cleanupDeadline;
      let childClosed = false;
      let childExitCode = null;
      let settled = false;
      const rootPid = Number.isInteger(child.pid) ? child.pid : null;
      const trackedWindowsDescendants = new Map();
      let windowsExitSnapshot = Promise.resolve();
      const appendProcessTreeDiagnostic = (message) => {
        if (!message) {
          return;
        }
        stderr += `\nProcess-tree termination diagnostic: ${message}`;
      };
      const trackWindowsDescendants = async () => {
        if (platform !== 'win32' || !Number.isInteger(rootPid)) {
          return [];
        }
        const descendants = await probeWindowsDescendantProcesses(rootPid);
        descendants.forEach((descendant) => {
          trackedWindowsDescendants.set(windowsProcessIdentityKey(descendant), descendant);
        });
        return descendants;
      };
      const finish = (exitCode) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        clearTimeout(cleanupDeadline);
        resolveExecution({
          exitCode,
          stdout,
          stderr,
          durationMs: Date.now() - startedAt,
          ...(timedOut
            ? {
                timedOut: true,
                timeoutMs,
                error: `Command timed out after ${timeoutMs} ms.`,
                errorCode: 'ETIMEDOUT',
                ...(terminationError ? { terminationError } : {}),
              }
            : orphanedProcessTree
              ? {
                  orphanedProcessTree: true,
                  error:
                    'Command exited before the process tree completed; descendant cleanup was required.',
                  errorCode: 'EORPHANED',
                  cleanupAttempted,
                  cleanupVerified,
                  ...(terminationError ? { terminationError } : {}),
                }
              : {}),
        });
      };
      const timeout = setTimeout(() => {
        timedOut = true;
        cleanupDeadline = setTimeout(() => {
          terminationError ??= `Process output remained open after ${processTreeTerminationTimeoutMs + processTreeCloseGraceMs} ms of timeout cleanup.`;
          try {
            child.kill();
          } catch (error) {
            terminationError += ` Fallback root termination failed: ${errorText(error)}`;
          }
          child.stdout?.destroy();
          child.stderr?.destroy();
          if (terminationError) {
            appendProcessTreeDiagnostic(terminationError);
          }
          finish(Number.isInteger(childExitCode) ? childExitCode : child.exitCode);
        }, processTreeTerminationTimeoutMs + processTreeCloseGraceMs);
        termination = Promise.resolve()
          .then(() => terminateProcessTree(child, platform))
          .then((error) => {
            terminationError = error;
            if (error) {
              appendProcessTreeDiagnostic(error);
            }
          })
          .catch((error) => {
            terminationError = errorText(error);
            appendProcessTreeDiagnostic(terminationError);
          })
          .finally(() => {
            if (childClosed) finish(childExitCode);
          });
      }, timeoutMs);

      if (platform === 'win32' && Number.isInteger(rootPid)) {
        child.once('exit', (exitCode) => {
          childExitCode = Number.isInteger(exitCode) ? exitCode : childExitCode;
          windowsExitSnapshot = trackWindowsDescendants().catch((error) => {
            appendProcessTreeDiagnostic(
              `Could not snapshot Windows descendants at process exit: ${errorText(error)}`,
            );
          });
        });
      }

      child.stdout?.setEncoding('utf8').on('data', (chunk) => {
        stdout += chunk;
      });
      child.stderr?.setEncoding('utf8').on('data', (chunk) => {
        stderr += chunk;
      });
      child.once('error', (error) => {
        if (!timedOut) {
          settled = true;
          clearTimeout(timeout);
          resolveExecution({
            exitCode: null,
            errorCode: error.code,
            error: errorText(error),
            stdout,
            stderr,
            durationMs: Date.now() - startedAt,
          });
        } else {
          terminationError ??= errorText(error);
          finish(Number.isInteger(childExitCode) ? childExitCode : null);
        }
      });
      child.once('close', (exitCode) => {
        clearTimeout(timeout);
        childClosed = true;
        childExitCode = exitCode;
        if (!timedOut && platform === 'win32' && exitCode === 0 && Number.isInteger(rootPid)) {
          termination = Promise.resolve()
            .then(() => windowsExitSnapshot)
            .then(() => trackWindowsDescendants())
            .then(async () => {
              if (trackedWindowsDescendants.size === 0) {
                return;
              }

              const aliveDescendants = await collectAliveWindowsProcessIdentities([
                ...trackedWindowsDescendants.values(),
              ]);
              if (aliveDescendants.length === 0) {
                return;
              }

              orphanedProcessTree = true;
              const descendantDiagnostic = `Command root exited before process-tree completion but left live descendants running: ${aliveDescendants.map((identity) => windowsProcessIdentityKey(identity)).join(', ')}`;
              terminationError = descendantDiagnostic;
              appendProcessTreeDiagnostic(descendantDiagnostic);

              const cleanupResult = await terminateWindowsDescendantProcesses(aliveDescendants);
              cleanupAttempted = cleanupResult.cleanupAttempted;
              cleanupVerified = cleanupResult.cleanupVerified;

              if (!cleanupResult.cleanupVerified) {
                const cleanupDiagnostic = cleanupResult.diagnostic
                  ? `${descendantDiagnostic}. ${cleanupResult.diagnostic}`
                  : `${descendantDiagnostic}. Descendant cleanup could not be verified.`;
                terminationError = cleanupDiagnostic;
                if (cleanupResult.diagnostic) {
                  appendProcessTreeDiagnostic(cleanupResult.diagnostic);
                } else {
                  appendProcessTreeDiagnostic('Descendant cleanup could not be verified.');
                }
              } else if (cleanupResult.diagnostic) {
                appendProcessTreeDiagnostic(cleanupResult.diagnostic);
              }
            })
            .catch((error) => {
              const probeDiagnostic = `Could not verify Windows descendant cleanup after process exit: ${errorText(error)}`;
              orphanedProcessTree = true;
              terminationError = probeDiagnostic;
              appendProcessTreeDiagnostic(probeDiagnostic);
            });
        }

        if (termination) {
          termination.finally(() => finish(exitCode));
        } else {
          finish(exitCode);
        }
      });
    });
  };
}
