package com.faceattendanceapp

import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme

import com.amplifyframework.ui.liveness.ui.FaceLivenessDetector
import com.amplifyframework.ui.liveness.ui.LivenessColorScheme
import com.amplifyframework.ui.liveness.model.FaceLivenessDetectionException

class LivenessActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    val sessionId = intent.getStringExtra(EXTRA_SESSION_ID)
    val region = intent.getStringExtra(EXTRA_REGION)

    if (sessionId.isNullOrBlank() || region.isNullOrBlank()) {
      LivenessModule.rejectPendingPromise("INVALID_INPUT", "Missing liveness session configuration.")
      finish()
      return
    }

    setContent {
      MaterialTheme(
        colorScheme = LivenessColorScheme.default(),
      ) {
        FaceLivenessDetector(
          sessionId = sessionId,
          region = region,
          onComplete = {
            LivenessModule.resolvePendingPromise(sessionId)
            finish()
          },
          onError = { error: FaceLivenessDetectionException ->
            Log.e("LivenessActivity", "Face liveness failed", error.throwable)
            LivenessModule.rejectPendingPromise(
              "LIVENESS_ERROR",
              error.message ?: "Face liveness failed.",
            )
            finish()
          },
        )
      }
    }
  }

  companion object {
    const val EXTRA_SESSION_ID = "session_id"
    const val EXTRA_REGION = "region"
  }

  override fun onDestroy() {
    super.onDestroy()
    if (isFinishing) {
      LivenessModule.rejectPendingPromise("LIVENESS_CANCELLED", "Face liveness was cancelled.")
    }
  }
}
