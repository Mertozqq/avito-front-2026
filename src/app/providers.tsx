import { QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { Provider } from 'react-redux';
import type { RouterProviderProps } from 'react-router-dom';
import { RouterProvider } from 'react-router-dom';

import { store } from '@/app/store';
import { appTheme } from '@/app/theme';
import { queryClient } from '@/shared/lib/query-client';

type AppProvidersProps = Pick<RouterProviderProps, 'router'>;

export const AppProviders = ({ router }: AppProvidersProps) => {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MantineProvider theme={appTheme} defaultColorScheme="light">
          <Notifications position="top-right" />
          <RouterProvider router={router} />
        </MantineProvider>
      </QueryClientProvider>
    </Provider>
  );
};
