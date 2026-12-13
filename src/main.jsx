import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/lora';
import '@fontsource-variable/nunito-sans';
import './styles.css';
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
