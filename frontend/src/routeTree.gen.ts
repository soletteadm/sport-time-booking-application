import { createRootRoute, createRoute } from '@tanstack/react-router';
import { RootLayout } from './components/RootLayout';
import { HomePage } from './pages/HomePage';
import { BookTimePage } from './pages/BookTimePage';
import { MyPagesPage } from './pages/MyPagesPage';
import { AdminPage } from './pages/AdminPage';
import { PaymentSuccessPage } from './pages/PaymentSuccessPage';
import { PaymentFailurePage } from './pages/PaymentFailurePage';

const rootRoute = createRootRoute({
  component: RootLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const bookTimeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/book-time',
  component: BookTimePage,
});

const myPagesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/my-pages',
  component: MyPagesPage,
});

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  component: AdminPage,
});

const paymentSuccessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment-success',
  component: PaymentSuccessPage,
});

const paymentFailureRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment-failure',
  component: PaymentFailurePage,
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  bookTimeRoute,
  myPagesRoute,
  adminRoute,
  paymentSuccessRoute,
  paymentFailureRoute,
]);
