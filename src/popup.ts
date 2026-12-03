import {InterfaceLocaleBoundary} from './ui/InterfaceLocaleBoundary';
import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {PopupApp} from './ui/PopupApp';
createRoot(document.getElementById('popup-root')!).render(createElement(InterfaceLocaleBoundary,null,createElement(PopupApp)));
