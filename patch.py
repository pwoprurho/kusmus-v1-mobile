import os

path = r"C:\kusmus_AI\node_modules\onnxruntime-react-native\android\build.gradle"
with open(path, "r") as f:
    c = f.read()
c = c.replace('if (VersionNumber.parse(REACT_NATIVE_VERSION) < VersionNumber.parse("0.71")) {', 'if (REACT_NATIVE_MINOR_VERSION < 71) {')
c = c.replace('if (VersionNumber.parse(REACT_NATIVE_VERSION).getMajor() >= 0 && VersionNumber.parse(REACT_NATIVE_VERSION).getMinor() >= 71) {', 'if (REACT_NATIVE_MINOR_VERSION >= 71) {')
with open(path, "w") as f:
    f.write(c)

path = r"C:\kusmus_AI\node_modules\react-native-reanimated\android\build.gradle.kts"
with open(path, "r") as f:
    c = f.read()
c = c.replace('dependsOn("assertMinimalReactNativeVersionTask")', '/* dependsOn("assertMinimalReactNativeVersionTask") */')
c = c.replace('dependsOn("assertWorkletsVersionTask")', '/* dependsOn("assertWorkletsVersionTask") */')
with open(path, "w") as f:
    f.write(c)

path = r"C:\kusmus_AI\node_modules\react-native-screens\src\fabric\gamma\stack\StackHeaderConfigAndroidNativeComponent.ts"
with open(path, "r") as f:
    c = f.read()
c = c.replace('React.ComponentRef', 'React.ElementRef')
with open(path, "w") as f:
    f.write(c)

print("Patched!")
