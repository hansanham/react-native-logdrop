#import "RNLogDrop.h"

static RNLogDrop* _sharedInstance = nil;

@implementation RNLogDrop

RCT_EXPORT_MODULE(RNLogDrop)

- (instancetype)init {
    self = [super init];
    if (self) {
        _sharedInstance = self;
    }
    return self;
}

+ (RNLogDrop *)sharedInstance {
    return _sharedInstance;
}

- (NSArray<NSString *> *)supportedEvents {
    return @[@"__logdrop_native"];
}

// JS에서 호출 가능 (TurboModule spec).
// 실제로는 native 코드에서 + (void)send:payload: 클래스 메서드를 쓰는 게 더 자연스러움.
RCT_EXPORT_METHOD(send:(NSString *)name payloadJson:(NSString *)payloadJson)
{
    NSDictionary* payload = @{};
    if (payloadJson.length > 0) {
        NSData* data = [payloadJson dataUsingEncoding:NSUTF8StringEncoding];
        payload = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] ?: @{};
    }

    NSMutableDictionary* body = [NSMutableDictionary dictionaryWithDictionary:payload];
    body[@"name"] = name;
    body[@"source"] = @"native-ios";

    [self sendEventWithName:@"__logdrop_native" body:body];
}

// Native 코드에서 직접 호출하는 클래스 메서드.
// 예: [RNLogDrop send:@"audio_push" payload:@{@"sampleRate": @(48000)}];
+ (void)send:(NSString *)name payload:(NSDictionary *)payload {
    RNLogDrop* instance = [self sharedInstance];
    if (instance == nil) return;

    NSMutableDictionary* body = [NSMutableDictionary dictionaryWithDictionary:payload ?: @{}];
    body[@"name"] = name;
    body[@"source"] = @"native-ios";

    [instance sendEventWithName:@"__logdrop_native" body:body];
}

#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params {
    return std::make_shared<facebook::react::NativeRNLogDropSpecJSI>(params);
}
#endif

@end
