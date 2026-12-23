// Production entry point. Always uses the live local API client; never falls back to invented test records.

import '@fontsource-variable/besley/wght.css';
import '@fontsource-variable/besley/wght-italic.css';
import '@fontsource-variable/spline-sans/wght.css';
import '@fontsource-variable/spline-sans-mono/wght.css';
import './styles/patina.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './app/routes';
import { ClientProvider } from './data/hooks';
import { LiveReconciliationClient } from './data/liveClient';
import { installIconStyles } from './ui/Icon3D';

installIconStyles();
// The running application uses only the local backend.
const client = new LiveReconciliationClient();
/* The single-file build is shown inside other pages, which own the address bar, so it keeps its route in memory. */
// The hash route is useful when serving the built app as static files; the single-file variant keeps routing in memory.
const router = import.meta.env.MODE === 'single' ? createMemoryRouter(routes) : createHashRouter(routes);
createRoot(document.getElementById('root')!).render(<StrictMode><ClientProvider client={client}><RouterProvider router={router} /></ClientProvider></StrictMode>);
