export const setGenericPassword = jest.fn(() => Promise.resolve('mockPass'));
export const getGenericPassword = jest.fn(() =>
  Promise.resolve({password: 'mockPass', username: 'mockUser'}),
);
export const resetGenericPassword = jest.fn(() => Promise.resolve(null));

// Biometric constants required by KUSMUS BiometricGate
export const getSupportedBiometryType = jest.fn(() =>
  Promise.resolve('FaceID'),
);

export const BIOMETRY_TYPE = {
  TOUCH_ID: 'TouchID',
  FACE_ID: 'FaceID',
  FINGERPRINT: 'Fingerprint',
  IRIS: 'Iris',
};

export const ACCESS_CONTROL = {
  BIOMETRY_CURRENT_SET: 'BiometryCurrentSet',
  BIOMETRY_ANY: 'BiometryAny',
};

export const ACCESSIBLE = {
  WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: 'WhenPasscodeSetThisDeviceOnly',
  WHEN_UNLOCKED: 'WhenUnlocked',
};

export const AUTHENTICATION_TYPE = {
  BIOMETRICS: 'AuthenticationWithBiometrics',
  DEVICE_PASSCODE_OR_BIOMETRICS: 'AuthenticationWithBiometricsDevicePasscode',
};
