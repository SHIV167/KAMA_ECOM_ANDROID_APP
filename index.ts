import './src/styles/global.css';
// Global tw import for babel plugin className transformation
import tw from './src/lib/tw';
(global as any).tw = tw;

import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
