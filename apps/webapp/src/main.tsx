/**
 * Application Entry Point
 *
 * @module @clearcompliance/webapp
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Apply stored theme before first render to prevent flash
const storedTheme = localStorage.getItem('theme') || 'light';
if (
  storedTheme === 'dark' ||
  (storedTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
) {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
