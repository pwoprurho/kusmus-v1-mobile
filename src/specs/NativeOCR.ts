import {NativeModules} from 'react-native';

export interface NativeOCRType {
  recognizeText(imageUri: string): Promise<string>;
}

const {NativeOCRModule} = NativeModules;

export default NativeOCRModule as NativeOCRType;
