package com.logdrop

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject

class RNLogDropModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val NAME = "RNLogDrop"
        private var instance: RNLogDropModule? = null

        /**
         * Native 코드에서 직접 호출하는 static 메서드.
         * 예: RNLogDropModule.send("audio_push", mapOf("sampleRate" to 48000))
         */
        @JvmStatic
        fun send(name: String, payload: Map<String, Any?> = emptyMap()) {
            val inst = instance ?: return
            val params = Arguments.createMap().apply {
                putString("name", name)
                putString("source", "native-android")
                for ((key, value) in payload) {
                    when (value) {
                        is String -> putString(key, value)
                        is Int -> putInt(key, value)
                        is Double -> putDouble(key, value)
                        is Long -> putDouble(key, value.toDouble())
                        is Float -> putDouble(key, value.toDouble())
                        is Boolean -> putBoolean(key, value)
                        null -> putNull(key)
                    }
                }
            }
            try {
                inst.reactContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("__logdrop_native", params)
            } catch (e: Exception) {
                // JS bridge not ready yet — silently drop
            }
        }
    }

    init {
        instance = this
    }

    override fun getName(): String = NAME

    // JS/TurboModule에서 호출. payloadJson은 JSON string.
    @ReactMethod
    fun send(name: String, payloadJson: String) {
        val payload = mutableMapOf<String, Any?>()
        try {
            val json = JSONObject(payloadJson)
            val keys = json.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                payload[key] = json.get(key)
            }
        } catch (e: Exception) {
            // invalid JSON — send with empty payload
        }
        Companion.send(name, payload)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Double) {}
}
