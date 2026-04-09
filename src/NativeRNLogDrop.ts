import { TurboModule, TurboModuleRegistry } from "react-native";

export interface Spec extends TurboModule {
  // Native 코드에서 호출. JS EventEmitter로 relay되어 기존 pipeline 사용.
  send: (name: string, payloadJson: string) => void;

  addListener: (eventName: string) => void;
  removeListeners: (count: number) => void;
}

export default TurboModuleRegistry.get<Spec>("RNLogDrop");
