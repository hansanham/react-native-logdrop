import type { DevMetricsClient } from "./DevMetrics";

export type NetworkMetricsOptions = {
  /** URL 패턴 필터. 이 패턴을 포함하는 URL만 기록. 비어있으면 전부. */
  includeUrls?: string[];
  /** URL 패턴 제외. 이 패턴을 포함하는 URL은 기록 안 함. */
  excludeUrls?: string[];
  /** 이 ms 이상 걸린 요청만 기록. 0이면 전부. Default: 0 */
  slowThresholdMs?: number;
  /** 요청 헤더를 기록할지. Default: false */
  captureRequestHeaders?: boolean;
  /** 응답 헤더를 기록할지. Default: false */
  captureResponseHeaders?: boolean;
};

type XHRWithMetrics = XMLHttpRequest & {
  _devMetrics?: {
    method: string;
    url: string;
    startMs: number;
    requestSize: number;
  };
};

const SELF_URL_MARKER = "/__dev_metrics";

const shouldInclude = (
  url: string,
  options: NetworkMetricsOptions
): boolean => {
  if (url.includes(SELF_URL_MARKER)) return false;

  if (options.excludeUrls?.length) {
    for (const pattern of options.excludeUrls) {
      if (url.includes(pattern)) return false;
    }
  }

  if (options.includeUrls?.length) {
    for (const pattern of options.includeUrls) {
      if (url.includes(pattern)) return true;
    }
    return false;
  }

  return true;
};

const parseHeaders = (headerString: string): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (!headerString) return headers;
  const lines = headerString.trim().split("\r\n");
  for (const line of lines) {
    const idx = line.indexOf(":");
    if (idx > 0) {
      headers[line.substring(0, idx).trim().toLowerCase()] = line
        .substring(idx + 1)
        .trim();
    }
  }
  return headers;
};

let enabled = false;

/**
 * 모든 fetch/XMLHttpRequest를 intercept해서 DevMetrics로 기록한다.
 * __DEV__ false면 no-op.
 *
 * @example
 * ```ts
 * import { DevMetrics, enableNetworkMetrics } from 'react-native-dev-metrics';
 * enableNetworkMetrics(DevMetrics);
 * ```
 */
export const enableNetworkMetrics = (
  metrics: DevMetricsClient,
  options: NetworkMetricsOptions = {}
): void => {
  if (!__DEV__) return;
  if (enabled) return;
  enabled = true;

  const slowThreshold = options.slowThresholdMs ?? 0;

  const XHRProto = XMLHttpRequest.prototype as XHRWithMetrics &
    typeof XMLHttpRequest.prototype;
  const originalOpen = XHRProto.open;
  const originalSend = XHRProto.send;

  XHRProto.open = function (
    this: XHRWithMetrics,
    method: string,
    url: string | URL,
    ...args: unknown[]
  ) {
    const urlStr = typeof url === "string" ? url : url.toString();
    this._devMetrics = { method, url: urlStr, startMs: 0, requestSize: 0 };
    return (originalOpen as Function).apply(this, [method, url, ...args]);
  };

  XHRProto.send = function (this: XHRWithMetrics, body?: unknown) {
    const dm = this._devMetrics;
    if (dm && shouldInclude(dm.url, options)) {
      dm.startMs = Date.now();
      dm.requestSize =
        typeof body === "string"
          ? body.length
          : body instanceof ArrayBuffer
          ? body.byteLength
          : 0;

      this.addEventListener("loadend", () => {
        const durationMs = Date.now() - dm.startMs;

        if (slowThreshold > 0 && durationMs < slowThreshold) return;

        const payload: Record<string, unknown> = {
          url: dm.url,
          method: dm.method,
          status: this.status,
          durationMs,
          requestSize: dm.requestSize,
          responseSize: this.response
            ? typeof this.response === "string"
              ? this.response.length
              : 0
            : 0,
        };

        if (options.captureResponseHeaders) {
          payload.responseHeaders = parseHeaders(
            this.getAllResponseHeaders() ?? ""
          );
        }

        if (options.captureRequestHeaders) {
          payload.requestHeaders = (
            this as unknown as { _headers?: unknown }
          )._headers;
        }

        metrics.send("network", payload);
      });

      this.addEventListener("error", () => {
        metrics.send("network_error", {
          url: dm.url,
          method: dm.method,
          durationMs: Date.now() - dm.startMs,
        });
      });

      this.addEventListener("timeout", () => {
        metrics.send("network_timeout", {
          url: dm.url,
          method: dm.method,
          durationMs: Date.now() - dm.startMs,
          timeout: this.timeout,
        });
      });
    }

    return (originalSend as Function).apply(this, [body]);
  };
};
