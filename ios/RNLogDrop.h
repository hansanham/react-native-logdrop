#import <React/RCTEventEmitter.h>

#ifdef RCT_NEW_ARCH_ENABLED
#import <RNLogDropSpec/RNLogDropSpec.h>

@interface RNLogDrop : RCTEventEmitter <NativeRNLogDropSpec>
@end
#else
#import <React/RCTBridgeModule.h>

@interface RNLogDrop : RCTEventEmitter <RCTBridgeModule>

+ (void)send:(NSString *)name payload:(NSDictionary *)payload;

@end
#endif
