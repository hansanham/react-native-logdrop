import { NativeEventEmitter, Platform } from "react-native";
import { LogDropClient } from "./LogDrop";
import { enableNetworkLogs } from "./NetworkLogs";
import NativeRNLogDrop from "./NativeRNLogDrop";
import type { LogDropOptions, MetricSource } from "./types";
import type { NetworkLogOptions } from "./NetworkLogs";

// 기본 singleton 인스턴스. 대부분의 경우 이것만 사용하면 된다.
const LogDrop = new LogDropClient();

// Native 모듈이 emit하는 이벤트를 JS pipeline으로 relay.
// Native에서 [RNLogDrop send:@"event" payload:@{...}] 또는
// RNLogDropModule.send("event", mapOf(...)) 호출하면
// JS의 LogDrop.send()로 이어져서 같은 JSONL 파일에 기록됨.
if (__DEV__ && NativeRNLogDrop != null) {
  const emitter = new NativeEventEmitter(NativeRNLogDrop);
  emitter.addListener("__logdrop_native", (event) => {
    const { name, source, ...rest } = event;
    if (typeof name === "string") {
      LogDrop.send(
        name,
        rest,
        (source as MetricSource) ??
          (Platform.OS === "ios" ? "native-ios" : "native-android")
      );
    }
  });
}

export { LogDrop, LogDropClient, enableNetworkLogs };
export type { LogDropOptions, MetricSource, NetworkLogOptions };
