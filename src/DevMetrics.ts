import { NativeModules, Platform, TurboModuleRegistry } from "react-native";
import type { DevMetricsOptions, MetricItem, MetricSource } from "./types";

const PATH = "/__dev_metrics";
const DEFAULT_FLUSH_INTERVAL_MS = 200;
const DEFAULT_MAX_QUEUE = 1000;
const DEFAULT_PORT = 8081;

// Metro 번들 URL에서 dev 머신 호스트를 자동 추출.
// New Architecture (TurboModule) / Legacy 양쪽에서 동작.
const detectHost = (): string => {
  // Legacy NativeModules
  const legacy = (NativeModules as { SourceCode?: { scriptURL?: string } })
    .SourceCode;
  if (legacy?.scriptURL) {
    const match = legacy.scriptURL.match(/^https?:\/\/([^:/]+)/);
    if (match) return match[1];
  }
  // TurboModuleRegistry (New Arch)
  try {
    type SourceCodeSpec = { getConstants: () => { scriptURL: string } };
    const turbo = TurboModuleRegistry.get<SourceCodeSpec>("SourceCode");
    const scriptURL = turbo?.getConstants?.().scriptURL;
    if (scriptURL) {
      const match = scriptURL.match(/^https?:\/\/([^:/]+)/);
      if (match) return match[1];
    }
  } catch {
    /* TurboModule 없으면 무시 */
  }
  return Platform.OS === "android" ? "10.0.2.2" : "localhost";
};

class DevMetricsClient {
  private queue: MetricItem[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private consecutiveFailures = 0;
  private baseUrl: string | null = null;

  private maxQueue: number;
  private flushIntervalMs: number;
  private hostOverride?: string;
  private portOverride?: number;

  constructor(options: DevMetricsOptions = {}) {
    this.maxQueue = options.maxQueue ?? DEFAULT_MAX_QUEUE;
    this.flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS;
    this.hostOverride = options.host;
    this.portOverride = options.port;
  }

  private getBaseUrl(): string {
    if (this.baseUrl !== null) return this.baseUrl;

    const host = this.hostOverride ?? detectHost();
    const port = this.portOverride ?? DEFAULT_PORT;
    this.baseUrl = `http://${host}:${port}${PATH}`;
    return this.baseUrl;
  }

  /** 메트릭 한 건 전송. __DEV__ false면 no-op. */
  send(
    name: string,
    payload: Record<string, unknown> = {},
    source: MetricSource = "js"
  ): void {
    if (!__DEV__) return;

    if (this.queue.length >= this.maxQueue) {
      this.queue.shift();
    }
    this.queue.push({
      ts: Date.now(),
      source,
      name,
      platform: Platform.OS,
      ...payload,
    });
    this.scheduleFlush();
  }

  /** 새 세션 파일로 회전. */
  async startSession(label?: string): Promise<void> {
    if (!__DEV__) return;
    try {
      await fetch(`${this.getBaseUrl()}/session/new`, { method: "POST" });
    } catch {
      /* 미들웨어 미설정이면 무시 */
    }
    if (label) {
      this.send("session_start", { label });
    }
  }

  /** 세션 종료 마커. */
  endSession(label?: string): void {
    this.send("session_end", { label });
  }

  private scheduleFlush(): void {
    if (this.flushTimer !== null) return;
    this.flushTimer = setTimeout(() => {
      this.flush().catch(() => undefined);
    }, this.flushIntervalMs);
  }

  private async flush(): Promise<void> {
    if (this.flushing || this.queue.length === 0) {
      this.flushTimer = null;
      return;
    }
    this.flushing = true;
    const batch = this.queue.splice(0, this.queue.length);
    const url = this.getBaseUrl();
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batch }),
      });
      if (!res.ok) throw new Error(`status=${res.status}`);
      this.consecutiveFailures = 0;
    } catch (e) {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures <= 3) {
        console.warn(
          `[DevMetrics] flush failed (${
            this.consecutiveFailures
          }) url=${url} batch=${batch.length} err=${
            (e as Error)?.message ?? String(e)
          }`
        );
      }
    } finally {
      this.flushing = false;
      this.flushTimer = null;
      if (this.queue.length > 0) {
        this.scheduleFlush();
      }
    }
  }
}

export { DevMetricsClient };
