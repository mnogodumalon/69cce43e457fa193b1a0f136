import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import { lazy, Suspense } from 'react';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import SkateboardAnmeldungPage from '@/pages/SkateboardAnmeldungPage';

const GruppenAnmeldungPage = lazy(() => import('@/pages/intents/GruppenAnmeldungPage'));
const KursVorbereitungPage = lazy(() => import('@/pages/intents/KursVorbereitungPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardOverview />} />
              <Route path="skateboard-anmeldung" element={<SkateboardAnmeldungPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="intents/gruppen-anmeldung" element={<Suspense fallback={null}><GruppenAnmeldungPage /></Suspense>} />
              <Route path="intents/kurs-vorbereitung" element={<Suspense fallback={null}><KursVorbereitungPage /></Suspense>} />
            </Route>
          </Routes>
        </ActionsProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
