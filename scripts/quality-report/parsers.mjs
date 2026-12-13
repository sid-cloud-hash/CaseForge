import { errorText } from './commands.mjs';

function parseJson(value, label) {
  let parsed = value;

  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch (error) {
      throw new Error(`${label} is not valid JSON: ${errorText(error)}`, { cause: error });
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object.`);
  }

  return parsed;
}

function nonNegativeInteger(value, label) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }

  return value;
}

export function parseVitestReport(value) {
  const report = parseJson(value, 'Vitest report');
  const totals = {
    total: nonNegativeInteger(report.numTotalTests, 'Vitest total tests'),
    passed: nonNegativeInteger(report.numPassedTests, 'Vitest passed tests'),
    failed: nonNegativeInteger(report.numFailedTests, 'Vitest failed tests'),
    skipped: nonNegativeInteger(report.numPendingTests, 'Vitest skipped tests'),
  };

  if (totals.passed + totals.failed + totals.skipped !== totals.total) {
    throw new Error('Vitest test outcome counts do not add up to the total test count.');
  }
  if (!Array.isArray(report.testResults)) {
    throw new Error('Vitest report must contain testResults.');
  }

  const suites = report.testResults.map((suite) => {
    if (typeof suite.name !== 'string' || !Array.isArray(suite.assertionResults)) {
      throw new Error('Each Vitest suite must include a name and assertionResults.');
    }

    return {
      name: suite.name,
      tests: suite.assertionResults.map((test) => {
        if (!['passed', 'failed', 'pending', 'skipped'].includes(test.status)) {
          throw new Error(`Unknown Vitest test outcome: ${String(test.status)}`);
        }
        return {
          name: test.fullName ?? test.title ?? '(unnamed test)',
          status: test.status === 'pending' ? 'skipped' : test.status,
        };
      }),
    };
  });

  return {
    status:
      totals.failed > 0
        ? 'failed'
        : totals.total > 0 && totals.skipped === 0
          ? 'passed'
          : 'incomplete',
    ...totals,
    suites,
  };
}

function collectPlaywrightTests(suites, parents = []) {
  const tests = [];

  for (const suite of suites) {
    const path = suite.title ? [...parents, suite.title] : parents;

    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const results = test.results ?? [];
        const lastResult = results.at(-1);
        const actualStatus =
          lastResult?.status ?? (test.expectedStatus === 'skipped' ? 'skipped' : 'unknown');
        const expectedStatus = test.expectedStatus ?? 'passed';
        const isSkipped = actualStatus === 'skipped';
        const status = isSkipped
          ? 'skipped'
          : actualStatus === expectedStatus
            ? 'passed'
            : 'failed';

        tests.push({
          name: [...path, spec.title ?? '(unnamed test)'].join(' › '),
          status,
          flaky: status === 'passed' && results.some((result) => result.status !== 'passed'),
          attempts: results.map((result, index) => ({
            retry: Number.isInteger(result.retry) ? result.retry : index,
            status: result.status ?? 'unknown',
            ...(result.error?.message ? { error: result.error.message } : {}),
          })),
        });
      }
    }

    for (const test of suite.tests ?? []) {
      const actualStatus = test.results?.at(-1)?.status ?? 'unknown';
      tests.push({
        name: [...path, test.title ?? '(unnamed test)'].join(' › '),
        status:
          actualStatus === 'passed' ? 'passed' : actualStatus === 'skipped' ? 'skipped' : 'failed',
        flaky:
          actualStatus === 'passed' &&
          (test.results ?? []).some((result) => result.status !== 'passed'),
        attempts: (test.results ?? []).map((result, index) => ({
          retry: Number.isInteger(result.retry) ? result.retry : index,
          status: result.status ?? 'unknown',
          ...(result.error?.message ? { error: result.error.message } : {}),
        })),
      });
    }

    tests.push(...collectPlaywrightTests(suite.suites ?? [], path));
  }

  return tests;
}

export function parsePlaywrightReport(value) {
  const report = parseJson(value, 'Playwright report');

  if (!Array.isArray(report.suites)) {
    throw new Error('Playwright report must contain suites.');
  }

  const tests = collectPlaywrightTests(report.suites);

  if (tests.length === 0) {
    throw new Error('Playwright report contains no test results.');
  }

  const totals = {
    total: tests.length,
    passed: tests.filter((test) => test.status === 'passed').length,
    failed: tests.filter((test) => test.status === 'failed').length,
    skipped: tests.filter((test) => test.status === 'skipped').length,
    flaky: tests.filter((test) => test.flaky).length,
  };

  return {
    status:
      totals.failed > 0
        ? 'failed'
        : totals.total > 0 && totals.skipped === 0 && totals.flaky === 0
          ? 'passed'
          : 'incomplete',
    ...totals,
    tests,
  };
}
