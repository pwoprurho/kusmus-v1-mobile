package com.facebook.react;

import android.app.Application;
import android.content.Context;
import android.content.res.Resources;

import com.facebook.react.ReactPackage;
import com.facebook.react.shell.MainPackageConfig;
import com.facebook.react.shell.MainReactPackage;
import java.util.Arrays;
import java.util.ArrayList;

// react-native-code-push
import com.microsoft.codepush.react.CodePush;
// @dr.pogodin/react-native-fs
import com.drpogodin.reactnativefs.ReactNativeFsPackage;
// @nozbe/watermelondb
import com.nozbe.watermelondb.WatermelonDBPackage;
// @pocketpalai/react-native-speech
import com.pocketpalai.speech.RNSpeechPackage;
// @react-native-async-storage/async-storage
import com.reactnativecommunity.asyncstorage.AsyncStoragePackage;
// @react-native-camera-roll/camera-roll
import com.reactnativecommunity.cameraroll.CameraRollPackage;
// @react-native-clipboard/clipboard
import com.reactnativecommunity.clipboard.ClipboardPackage;
// @react-native-community/geolocation
import com.reactnativecommunity.geolocation.GeolocationPackage;
// @react-native-community/slider
import com.reactnativecommunity.slider.ReactSliderPackage;
// @react-native-documents/picker
import com.reactnativedocumentpicker.RNDocumentPickerPackage;
// @react-native-firebase/app
import io.invertase.firebase.app.ReactNativeFirebaseAppPackage;
// @react-native-firebase/app-check
import io.invertase.firebase.appcheck.ReactNativeFirebaseAppCheckPackage;
// @react-native-google-signin/google-signin
import com.reactnativegooglesignin.RNGoogleSigninPackage;
// @react-native-masked-view/masked-view
import org.reactnative.maskedview.RNCMaskedViewPackage;
// @react-native-picker/picker
import com.reactnativecommunity.picker.RNCPickerPackage;
// llama.rn
import com.rnllama.RNLlamaPackage;
// onnxruntime-react-native
import ai.onnxruntime.reactnative.OnnxruntimePackage;
// react-native-config
import com.lugg.RNCConfig.RNCConfigPackage;
// react-native-device-info
import com.learnium.RNDeviceInfo.RNDeviceInfo;
// react-native-gesture-handler
import com.swmansion.gesturehandler.RNGestureHandlerPackage;
// react-native-get-random-values
import org.linusu.RNGetRandomValuesPackage;
// react-native-haptic-feedback
import com.mkuczera.RNReactNativeHapticFeedbackPackage;
// react-native-image-picker
import com.imagepicker.ImagePickerPackage;
// react-native-keyboard-controller
import com.reactnativekeyboardcontroller.KeyboardControllerPackage;
// react-native-keychain
import com.oblador.keychain.KeychainPackage;
// react-native-linear-gradient
import com.BV.LinearGradient.LinearGradientPackage;
// react-native-reanimated
import com.swmansion.reanimated.ReanimatedPackage;
// react-native-safe-area-context
import com.th3rdwave.safeareacontext.SafeAreaContextPackage;
// react-native-screens
import com.swmansion.rnscreens.RNScreensPackage;
// react-native-share
import cl.json.RNSharePackage;
// react-native-svg
import com.horcrux.svg.SvgPackage;
// react-native-vector-icons
import com.oblador.vectoricons.VectorIconsPackage;
// react-native-vision-camera
import com.mrousavy.camera.react.CameraPackage;
// react-native-worklets
import com.swmansion.worklets.WorkletsPackage;

@SuppressWarnings("deprecation")
public class PackageList {
  private Application application;
  private ReactNativeHost reactNativeHost;
  private MainPackageConfig mConfig;

  public PackageList(ReactNativeHost reactNativeHost) {
    this(reactNativeHost, null);
  }

  public PackageList(Application application) {
    this(application, null);
  }

  public PackageList(ReactNativeHost reactNativeHost, MainPackageConfig config) {
    this.reactNativeHost = reactNativeHost;
    mConfig = config;
  }

  public PackageList(Application application, MainPackageConfig config) {
    this.reactNativeHost = null;
    this.application = application;
    mConfig = config;
  }

  private ReactNativeHost getReactNativeHost() {
    return this.reactNativeHost;
  }

  private Resources getResources() {
    return this.getApplication().getResources();
  }

  private Application getApplication() {
    if (this.reactNativeHost == null) return this.application;
    return this.reactNativeHost.getApplication();
  }

  private Context getApplicationContext() {
    return this.getApplication().getApplicationContext();
  }

  public ArrayList<ReactPackage> getPackages() {
    return new ArrayList<>(Arrays.<ReactPackage>asList(
      new MainReactPackage(mConfig),
      new CodePush(getResources().getString(org.kusmus.R.string.CodePushDeploymentKey), getApplicationContext(), org.kusmus.BuildConfig.DEBUG),
      new ReactNativeFsPackage(),
      new WatermelonDBPackage(),
      new RNSpeechPackage(),
      new AsyncStoragePackage(),
      new CameraRollPackage(),
      new ClipboardPackage(),
      new GeolocationPackage(),
      new ReactSliderPackage(),
      new RNDocumentPickerPackage(),
      new ReactNativeFirebaseAppPackage(),
      new ReactNativeFirebaseAppCheckPackage(),
      new RNGoogleSigninPackage(),
      new RNCMaskedViewPackage(),
      new RNCPickerPackage(),
      new RNLlamaPackage(),
      new OnnxruntimePackage(),
      new RNCConfigPackage(),
      new RNDeviceInfo(),
      new RNGestureHandlerPackage(),
      new RNGetRandomValuesPackage(),
      new RNReactNativeHapticFeedbackPackage(),
      new ImagePickerPackage(),
      new KeyboardControllerPackage(),
      new KeychainPackage(),
      new LinearGradientPackage(),
      new ReanimatedPackage(),
      new SafeAreaContextPackage(),
      new RNScreensPackage(),
      new RNSharePackage(),
      new SvgPackage(),
      new VectorIconsPackage(),
      new CameraPackage(),
      new WorkletsPackage()
    ));
  }
}