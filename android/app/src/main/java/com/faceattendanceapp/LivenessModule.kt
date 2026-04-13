package com.faceattendanceapp

import android.content.Intent
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class LivenessModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LivenessModule"

  @ReactMethod
  fun startLiveness(sessionId: String, region: String, promise: Promise) {
val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No active Android activity is available.")
      return
    }

    if (pendingPromise != null) {
      promise.reject("IN_PROGRESS", "A liveness check is already in progress.")
      return
    }

    pendingPromise = promise

    val intent = Intent(reactApplicationContext, LivenessActivity::class.java).apply {
      putExtra(LivenessActivity.EXTRA_SESSION_ID, sessionId)
      putExtra(LivenessActivity.EXTRA_REGION, region)
    }

reactContext.currentActivity?.startActivity(intent)
  }

  companion object {
    private var pendingPromise: Promise? = null

    fun resolvePendingPromise(sessionId: String) {
      pendingPromise?.resolve(sessionId)
      pendingPromise = null
    }

    fun rejectPendingPromise(code: String, message: String) {
      pendingPromise?.reject(code, message)
      pendingPromise = null
    }
  }
}
