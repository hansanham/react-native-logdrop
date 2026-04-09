# react-native-logdrop

Drop structured logs from your React Native app to dev machine files. **Built for LLM analysis.**

Dev 빌드에서만 동작하며, production에서는 완전 no-op (`__DEV__` guard).

## 문제

LLM 코딩 에이전트 (Claude Code, Cursor 등)는 파일만 읽을 수 있다.
앱의 로그는 디바이스(logcat/Console.app)에 있어서 LLM이 직접 접근 못한다.

이 라이브러리는 앱의 로그를 **Metro dev server를 경유해 dev 머신의 JSONL 파일로 drop**한다.
LLM은 그 파일을 `Read`로 바로 분석할 수 있다.

```
[App on device]                          [Dev machine]
  LogDrop.send('event', {data})
    ↓ fetch (same Metro origin, ATS safe)
  Metro :8081/__logdrop  ────────→  tmp/logdrop/latest.jsonl
                                       ↑ LLM이 Read 가능
```

## Setup

### 1. Install

```bash
yarn add -D react-native-logdrop
```

### 2. Metro config (1줄)

```js
// metro.config.js
const { withLogDrop } = require('react-native-logdrop/metro');

module.exports = withLogDrop(
  mergeConfig(getDefaultConfig(__dirname), config)
);
```

### 3. Use

```ts
import { LogDrop } from 'react-native-logdrop';

// 어디서든 한 줄로 로그 drop
LogDrop.send('api_response', {
  endpoint: '/users',
  statusCode: 200,
  latencyMs: 150,
});

// 세션 관리 (시나리오별 파일 분리)
await LogDrop.startSession('login_flow');
LogDrop.endSession();
```

### 4. Network debugging (optional)

```ts
import { LogDrop, enableNetworkLogs } from 'react-native-logdrop';

// 앱 시작 시 한 번. 모든 fetch/XHR이 자동 기록됨.
enableNetworkLogs(LogDrop);

// 옵션으로 필터링 가능
enableNetworkLogs(LogDrop, {
  includeUrls: ['api.example.com'],        // 이 패턴 포함하는 URL만
  excludeUrls: ['sentry.io', 'analytics'], // 이 패턴 포함하는 URL 제외
  slowThresholdMs: 500,                    // 500ms 이상만 기록
  captureResponseHeaders: false,
  captureRequestHeaders: false,
});
```

자동 기록되는 이벤트:

| name | 설명 |
|---|---|
| `network` | 정상 완료된 요청 (status, durationMs, requestSize, responseSize) |
| `network_error` | 네트워크 에러 (연결 실패 등) |
| `network_timeout` | 타임아웃 |

LLM 분석 예시:

```bash
# 느린 요청 찾기
jq -s 'map(select(.name=="network" and .durationMs > 1000))' tmp/logdrop/latest.jsonl

# 에러 응답만
jq -s 'map(select(.name=="network" and .status >= 400))' tmp/logdrop/latest.jsonl

# 엔드포인트별 평균 latency
jq -s 'map(select(.name=="network")) | group_by(.url) | map({url: .[0].url, avg: (map(.durationMs)|add/length), count: length})' tmp/logdrop/latest.jsonl
```

## Output

`tmp/logdrop/latest.jsonl` (symlink → 현재 세션 파일)

```jsonl
{"recvTs":1775694183309,"ts":1775694183003,"source":"js","platform":"ios","name":"api_response","endpoint":"/users","statusCode":200,"latencyMs":150}
{"recvTs":1775694184509,"ts":1775694184200,"source":"js","platform":"ios","name":"network","url":"https://api.example.com/posts","method":"POST","status":201,"durationMs":230}
```

## LLM Analysis

### Claude Code에서

```
Read tmp/logdrop/latest.jsonl
```

### jq로 통계

```bash
# 이벤트별 카운트
jq -r '.name' tmp/logdrop/latest.jsonl | sort | uniq -c | sort -rn

# api_response 평균 latency
jq -s 'map(select(.name=="api_response")) | (map(.latencyMs) | add/length)' tmp/logdrop/latest.jsonl

# 특정 시간 이후만
jq -s 'map(select(.ts > 1775694183000))' tmp/logdrop/latest.jsonl
```

## API

### `LogDrop.send(name, payload?, source?)`

로그 한 건 전송. `__DEV__` false면 no-op.

| param | type | default | description |
|---|---|---|---|
| `name` | `string` | required | 이벤트 이름 |
| `payload` | `Record<string, unknown>` | `{}` | 자유 형식 데이터 |
| `source` | `string` | `'js'` | 출처 (native-ios, native-android 등) |

자동 enrichment 필드: `ts`, `source`, `platform` (ios/android)

### `LogDrop.startSession(label?)`

새 세션 파일로 회전. 시나리오별 분리에 유용.

### `LogDrop.endSession(label?)`

세션 종료 마커 전송.

### `new LogDropClient(options)`

커스텀 인스턴스 생성.

| option | type | default | description |
|---|---|---|---|
| `maxQueue` | `number` | 1000 | 최대 큐 크기 |
| `flushIntervalMs` | `number` | 200 | flush 주기 (ms) |
| `host` | `string` | auto-detect | dev 머신 호스트 |
| `port` | `number` | 8081 | Metro 포트 |

## Metro Middleware Endpoints

| endpoint | method | description |
|---|---|---|
| `/__logdrop` | POST | 로그 전송 (`{name, ...}` 또는 `{batch: [...]}`) |
| `/__logdrop/session/new` | POST | 새 세션 파일로 회전 |
| `/__logdrop/clear` | POST | 현재 세션 파일 비우기 |
| `/__logdrop/health` | GET | `{ok, file, totalLines, totalBytes}` |

## Options (Metro)

```js
module.exports = withLogDrop(config, {
  outputDir: 'tmp/my-logs',  // default: tmp/logdrop
});
```

## Design Decisions

- **Metro 미들웨어**: 별도 서버가 아닌 Metro의 같은 origin(8081) 사용. iOS 실기기 ATS(App Transport Security)가 임의 http 호스트를 차단하므로 같은 origin이어야 함.
- **JSONL 포맷**: jq로 바로 필터링/집계 가능. LLM이 한 줄씩 읽기 편함.
- **`__DEV__` guard**: production 빌드에서 완전 제거. tree-shake 가능.
- **Queue + batch flush**: 매 send마다 fetch하지 않고 200ms 모아서 한 번에. 앱 성능 영향 최소.
- **Auto host detection**: New Architecture (TurboModuleRegistry) / Legacy (NativeModules) 양쪽 지원. Metro의 scriptURL에서 dev 머신 IP 자동 추출.

## License

MIT
