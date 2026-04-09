import { DevMetricsClient } from "./DevMetrics";
import { enableNetworkMetrics } from "./NetworkMetrics";
import type { DevMetricsOptions, MetricSource } from "./types";
import type { NetworkMetricsOptions } from "./NetworkMetrics";

// 기본 singleton 인스턴스. 대부분의 경우 이것만 사용하면 된다.
const DevMetrics = new DevMetricsClient();

export { DevMetrics, DevMetricsClient, enableNetworkMetrics };
export type { DevMetricsOptions, MetricSource, NetworkMetricsOptions };
