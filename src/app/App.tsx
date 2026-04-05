import { AppProviders } from '@/app/providers';
import { router } from '@/routes/router';

export const App = () => {
  return <AppProviders router={router} />;
};
