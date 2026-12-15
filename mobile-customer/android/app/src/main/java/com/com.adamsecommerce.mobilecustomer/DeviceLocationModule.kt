package com.adamsecommerce.mobilecustomer

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.atomic.AtomicBoolean

class DeviceLocationModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "DeviceLocation"

  @SuppressLint("MissingPermission")
  @ReactMethod
  fun getCurrentPosition(promise: Promise) {
    val fineGranted = ContextCompat.checkSelfPermission(
      reactContext,
      Manifest.permission.ACCESS_FINE_LOCATION,
    ) == PackageManager.PERMISSION_GRANTED
    val coarseGranted = ContextCompat.checkSelfPermission(
      reactContext,
      Manifest.permission.ACCESS_COARSE_LOCATION,
    ) == PackageManager.PERMISSION_GRANTED

    if (!fineGranted && !coarseGranted) {
      promise.reject("PERMISSION_DENIED", "Location permission is not granted.")
      return
    }

    val manager = reactContext.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
    if (manager == null) {
      promise.reject("UNAVAILABLE", "Location service is unavailable.")
      return
    }

    val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
      .filter { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) }

    if (providers.isEmpty()) {
      promise.reject("GPS_DISABLED", "Please turn on device GPS/Location services.")
      return
    }

    // Use a recent cached fix (< 2 minutes old) if available, otherwise request a fresh fix.
    var bestRecent: Location? = null
    val twoMinutesAgo = System.currentTimeMillis() - 120_000L
    for (provider in providers) {
      val loc = runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
      if (loc != null && loc.time >= twoMinutesAgo) {
        if (bestRecent == null || loc.accuracy < bestRecent.accuracy) {
          bestRecent = loc
        }
      }
    }

    if (bestRecent != null) {
      resolveLocation(promise, bestRecent)
      return
    }

    val settled = AtomicBoolean(false)
    val mainHandler = Handler(Looper.getMainLooper())
    val targetProvider = providers.first()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      mainHandler.post {
        try {
          manager.getCurrentLocation(
            targetProvider,
            null,
            reactContext.mainExecutor,
          ) { location ->
            if (settled.compareAndSet(false, true)) {
              if (location != null) {
                resolveLocation(promise, location)
              } else {
                fallbackLastKnown(manager, providers, promise)
              }
            }
          }
        } catch (e: Exception) {
          if (settled.compareAndSet(false, true)) {
            fallbackLastKnown(manager, providers, promise)
          }
        }
      }
    } else {
      val listener = object : LocationListener {
        override fun onLocationChanged(location: Location) {
          if (settled.compareAndSet(false, true)) {
            runCatching { manager.removeUpdates(this) }
            resolveLocation(promise, location)
          }
        }
        @Deprecated("Deprecated in Java")
        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
        override fun onProviderEnabled(provider: String) {}
        override fun onProviderDisabled(provider: String) {}
      }

      mainHandler.post {
        try {
          @Suppress("DEPRECATION")
          manager.requestSingleUpdate(targetProvider, listener, Looper.getMainLooper())
        } catch (_: Exception) {
          if (settled.compareAndSet(false, true)) {
            fallbackLastKnown(manager, providers, promise)
          }
        }
      }

      mainHandler.postDelayed({
        if (settled.compareAndSet(false, true)) {
          runCatching { manager.removeUpdates(listener) }
          fallbackLastKnown(manager, providers, promise)
        }
      }, 8000L)
    }
  }

  @SuppressLint("MissingPermission")
  private fun fallbackLastKnown(
    manager: LocationManager,
    providers: List<String>,
    promise: Promise,
  ) {
    var fallback: Location? = null
    for (provider in providers) {
      val loc = runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
      if (loc != null && (fallback == null || loc.time > fallback.time)) {
        fallback = loc
      }
    }
    if (fallback != null) {
      resolveLocation(promise, fallback)
    } else {
      promise.reject("TIMEOUT", "Could not detect current GPS location. Please enter your pincode.")
    }
  }

  private fun resolveLocation(promise: Promise, location: Location) {
    val map = Arguments.createMap().apply {
      putDouble("latitude", location.latitude)
      putDouble("longitude", location.longitude)
      putDouble("accuracy", location.accuracy.toDouble())
    }
    promise.resolve(map)
  }
}
