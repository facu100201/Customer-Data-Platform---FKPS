import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Guard } from './components/Guard';
import { Layout } from './components/Layout';
import { EmptyState } from './components/ui';
import { AuthProvider } from './hooks/useAuth';
import { Login } from './pages/Login';
import './styles/index.css';

// Cada sección se descarga al entrar a ella: el login y la terminal no cargan Recharts ni el simulador.
// El Suspense que las espera está en Layout, alrededor del <Outlet />.
const Activations = lazy(() => import('./pages/Activations').then((m) => ({ default: m.Activations })));
const Customers = lazy(() => import('./pages/Customers').then((m) => ({ default: m.Customers })));
const CustomerProfile = lazy(() => import('./pages/Customers').then((m) => ({ default: m.CustomerProfile })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Identities = lazy(() => import('./pages/Operations').then((m) => ({ default: m.Identities })));
const QaAudit = lazy(() => import('./pages/Operations').then((m) => ({ default: m.QaAudit })));
const Security = lazy(() => import('./pages/Operations').then((m) => ({ default: m.Security })));
const Terminals = lazy(() => import('./pages/Operations').then((m) => ({ default: m.Terminals })));
const Segments = lazy(() => import('./pages/Segments').then((m) => ({ default: m.Segments })));
const Simulator = lazy(() => import('./pages/Simulator').then((m) => ({ default: m.Simulator })));
const Terminal = lazy(() => import('./pages/Terminal').then((m) => ({ default: m.Terminal })));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <Guard>
                <Layout />
              </Guard>
            }
          >
            <Route
              index
              element={
                <Guard perm="dashboard:read">
                  <Dashboard />
                </Guard>
              }
            />
            <Route
              path="terminal"
              element={
                <Guard perm="events:write">
                  <Terminal />
                </Guard>
              }
            />
            <Route
              path="clientes"
              element={
                <Guard perm="customers:read">
                  <Customers />
                </Guard>
              }
            />
            <Route
              path="clientes/:id"
              element={
                <Guard perm="customers:read">
                  <CustomerProfile />
                </Guard>
              }
            />
            <Route
              path="identidades"
              element={
                <Guard perm="merges:review">
                  <Identities />
                </Guard>
              }
            />
            <Route
              path="segmentos"
              element={
                <Guard perm="segments:read">
                  <Segments />
                </Guard>
              }
            />
            <Route
              path="activaciones"
              element={
                <Guard perm="segments:read">
                  <Activations />
                </Guard>
              }
            />
            <Route
              path="simulador"
              element={
                <Guard perm="simulator:run">
                  <Simulator />
                </Guard>
              }
            />
            <Route
              path="terminales"
              element={
                <Guard perm="terminals:read">
                  <Terminals />
                </Guard>
              }
            />
            <Route
              path="seguridad"
              element={
                <Guard perm="security:read">
                  <Security />
                </Guard>
              }
            />
            <Route
              path="qa"
              element={
                <Guard perm="audit:read">
                  <QaAudit />
                </Guard>
              }
            />
            <Route
              path="*"
              element={
                <div className="card">
                  <EmptyState icon="info" title="Página no encontrada.">
                    Revisa la dirección o vuelve al menú de la izquierda.
                  </EmptyState>
                </div>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
