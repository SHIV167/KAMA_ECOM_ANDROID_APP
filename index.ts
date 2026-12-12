import './src/styles/global.css';
// Global tw import for babel plugin className transformation
// babel-plugin-twrnc-classname generates globalThis.tw.style() calls
import tw from './src/lib/tw';
(globalThis as any).tw = tw;

import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
