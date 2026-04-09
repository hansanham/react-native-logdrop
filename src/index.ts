import { LogDropClient } from "./LogDrop";
import { enableNetworkLogs } from "./NetworkLogs";
import type { LogDropOptions, MetricSource } from "./types";
import type { NetworkLogOptions } from "./NetworkLogs";

// 기본 singleton 인스턴스. 대부분의 경우 이것만 사용하면 된다.
const LogDrop = new LogDropClient();

export { LogDrop, LogDropClient, enableNetworkLogs };
export type { LogDropOptions, MetricSource, NetworkLogOptions };
