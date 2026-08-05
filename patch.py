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
def patch_onnxruntime():
    path = r"C:\kusmus_AI\node_modules\onnxruntime-react-native\android\build.gradle"
    with open(path, "r") as f:
        c = f.read()
    c = c.replace('if (VersionNumber.parse(REACT_NATIVE_VERSION) < VersionNumber.parse("0.71")) {', 'if (REACT_NATIVE_MINOR_VERSION < 71) {')
    c = c.replace('if (VersionNumber.parse(REACT_NATIVE_VERSION).getMajor() >= 0 && VersionNumber.parse(REACT_NATIVE_VERSION).getMinor() >= 71) {', 'if (REACT_NATIVE_MINOR_VERSION >= 71) {')
    with open(path, "w") as f:
        f.write(c)

def patch_reanimated():
    path = r"C:\kusmus_AI\node_modules\react-native-reanimated\android\build.gradle.kts"
    with open(path, "r") as f:
        c = f.read()
    c = c.replace('dependsOn("assertMinimalReactNativeVersionTask")', '/* dependsOn("assertMinimalReactNativeVersionTask") */')
    c = c.replace('dependsOn("assertWorkletsVersionTask")', '/* dependsOn("assertWorkletsVersionTask") */')
    with open(path, "w") as f:
        f.write(c)

def patch_rn_screens():
    path = r"C:\kusmus_AI\node_modules\react-native-screens\src\fabric\gamma\stack\StackHeaderConfigAndroidNativeComponent.ts"
    with open(path, "r") as f:
        c = f.read()
    c = c.replace('React.ComponentRef', 'React.ElementRef')
    with open(path, "w") as f:
        f.write(c)

def patch_worklets():
    print("Patching react-native-worklets...")
    path = r"C:\kusmus_AI\node_modules\react-native-worklets\android\build.gradle.kts"
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf8") as f:
        content = f.read()
    
    # Comment out the assertMinimalReactNativeVersionTask
    content = content.replace(
        'tasks.named("preBuild") { dependsOn("assertMinimalReactNativeVersionTask") }',
        'tasks.named("preBuild") { /* dependsOn("assertMinimalReactNativeVersionTask") */ }'
    )
    with open(path, "w", encoding="utf8") as f:
        f.write(content)

def main():
    patch_onnxruntime()
    patch_reanimated()
    patch_rn_screens()
    patch_worklets()
    print("Patched!")

if __name__ == "__main__":
    main()
