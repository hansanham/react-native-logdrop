export type MetricSource = "js" | "native-ios" | "native-android" | string;

export type MetricItem = {
  ts: number;
  source: MetricSource;
  name: string;
  [key: string]: unknown;
};

export type DevMetricsOptions = {
  /** Maximum queued items before oldest are dropped. Default: 1000 */
  maxQueue?: number;
  /** Flush interval in ms. Default: 200 */
  flushIntervalMs?: number;
  /** Custom host override. Default: auto-detected from Metro scriptURL */
  host?: string;
  /** Custom port override. Default: 8081 (Metro) */
  port?: number;
};
