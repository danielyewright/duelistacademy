import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import {applyAppearance} from './appearance.js';
import 'bootstrap/dist/css/bootstrap.css';
import './theme.css';
import './styles.css';
applyAppearance();
createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
