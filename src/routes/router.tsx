import { createBrowserRouter, Navigate } from 'react-router-dom';

import { AdDetailsPage } from '@/pages/AdDetailsPage';
import { AdEditPage } from '@/pages/AdEditPage';
import { AdsListPage } from '@/pages/AdsListPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate replace to="/ads" />,
  },
  {
    path: '/ads',
    element: <AdsListPage />,
  },
  {
    path: '/ads/:id',
    element: <AdDetailsPage />,
  },
  {
    path: '/ads/:id/edit',
    element: <AdEditPage />,
  },
]);
