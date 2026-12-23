// Isolated browser QA entry point. This module is built in place of main.tsx only by the test workflow.

import '@fontsource-variable/besley/wght.css';
import '@fontsource-variable/besley/wght-italic.css';
import '@fontsource-variable/spline-sans/wght.css';
import '@fontsource-variable/spline-sans-mono/wght.css';
import '../styles/patina.css';
import '../styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../app/routes';
import { ClientProvider } from '../data/hooks';
import { MockReconciliationClient } from '../data/mock/mockClient';
import { installIconStyles } from '../ui/Icon3D';

installIconStyles();
// QA deliberately uses invented in-memory records. The production entry point uses the live local API.
const client = new MockReconciliationClient();
/* The single-file build is shown inside other pages, which own the address bar, so it keeps its route in memory. */
const router = import.meta.env.MODE === 'single' ? createMemoryRouter(routes) : createHashRouter(routes);
createRoot(document.getElementById('root')!).render(<StrictMode><ClientProvider client={client}><RouterProvider router={router} /></ClientProvider></StrictMode>);
