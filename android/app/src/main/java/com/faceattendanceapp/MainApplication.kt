package com.faceattendanceapp

import android.app.Application
import com.amplifyframework.auth.cognito.AWSCognitoAuthPlugin
import com.amplifyframework.core.Amplify
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(LivenessPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    try {
      Amplify.addPlugin(AWSCognitoAuthPlugin())
      Amplify.configure(applicationContext)
    } catch (e: Exception) {
      // Ignore repeated initialization during reloads.
    }
    loadReactNative(this)
  }
}
