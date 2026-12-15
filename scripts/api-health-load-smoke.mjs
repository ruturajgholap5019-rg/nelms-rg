import { performance } from 'node:perf_hooks';

const baseUrl = new URL(process.env.NCLMS_LOAD_TEST_BASE_URL ?? 'http://127.0.0.1:4000');
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const apiPrefix = process.env.NCLMS_LOAD_TEST_API_PREFIX ?? 'api/v1';
if (!['http:', 'https:'].includes(baseUrl.protocol) || !loopbackHosts.has(baseUrl.hostname)) {
  throw new Error('Health load smoke must target a loopback HTTP or HTTPS API URL.');
}
if (baseUrl.pathname !== '/' || baseUrl.search || baseUrl.hash) {
  throw new Error('NCLMS_LOAD_TEST_BASE_URL must contain only the API origin.');
}
if (!/^[a-zA-Z0-9]+(?:[/-][a-zA-Z0-9]+)*$/.test(apiPrefix)) {
  throw new Error('NCLMS_LOAD_TEST_API_PREFIX must be a relative API path.');
}

function readBoundedInteger(name, fallback, maximum) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw))
    throw new Error(`${name} must be a positive integer no greater than ${maximum}.`);
  const value = Number(raw);
  if (value < 1 || value > maximum) {
    throw new Error(`${name} must be a positive integer no greater than ${maximum}.`);
  }
  return value;
}

const requestCount = readBoundedInteger('NCLMS_LOAD_TEST_REQUESTS', 100, 1000);
const concurrency = Math.min(
  readBoundedInteger('NCLMS_LOAD_TEST_CONCURRENCY', 10, 25),
  requestCount,
);

async function measureEndpoint(path) {
  const latencies = [];
  let failures = 0;
  let nextRequest = 0;
  const startedAt = performance.now();

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (nextRequest < requestCount) {
        nextRequest += 1;
        const requestStartedAt = performance.now();
        try {
          const response = await fetch(new URL(path, baseUrl), {
            signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) failures += 1;
          await response.body?.cancel();
        } catch {
          failures += 1;
        } finally {
          latencies.push(performance.now() - requestStartedAt);
        }
      }
    }),
  );

  const elapsedMs = performance.now() - startedAt;
  latencies.sort((left, right) => left - right);
  const percentile = (fraction) =>
    Number(latencies[Math.ceil(latencies.length * fraction) - 1].toFixed(2));
  const result = {
    path,
    requests: requestCount,
    concurrency,
    failures,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    requestsPerSecond: Number((requestCount / (elapsedMs / 1000)).toFixed(2)),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
  };
  console.log(JSON.stringify(result));
  return failures === 0;
}

const livePassed = await measureEndpoint(`/${apiPrefix}/health/live`);
const readyPassed = await measureEndpoint(`/${apiPrefix}/health/ready`);
if (!livePassed || !readyPassed) process.exitCode = 1;
