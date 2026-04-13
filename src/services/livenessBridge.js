import {NativeModules, Platform} from 'react-native';

const {LivenessModule} = NativeModules;

export async function startAndroidLiveness({sessionId, region}) {
  if (Platform.OS !== 'android') {
    throw new Error('Android liveness is the only implemented path right now.');
  }

  if (!LivenessModule?.startLiveness) {
    throw new Error('Android liveness module is not available.');
  }

  return LivenessModule.startLiveness(sessionId, region);
}
