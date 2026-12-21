import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { appStore } from './store/appStore.js';
import './styles/tokens.css';
import './styles/components.css';
import './styles/foundation.css';
import './components/workouts/workouts.css';

const container = document.getElementById('root');

createRoot(container).render(
  <StrictMode>
    <App store={appStore} />
  </StrictMode>,
);
