import { DevMetricsClient } from "./DevMetrics";
import type { DevMetricsOptions, MetricSource } from "./types";

// 기본 singleton 인스턴스. 대부분의 경우 이것만 사용하면 된다.
const DevMetrics = new DevMetricsClient();

export { DevMetrics, DevMetricsClient };
export type { DevMetricsOptions, MetricSource };
