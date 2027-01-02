import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  createHashRouter,
  RouterProvider,
  Link,
  useRouteError,
  isRouteErrorResponse,
} from 'react-router'
import { MotionConfig } from 'motion/react'
import { App, Shell, PublicView } from './Shell'
import { Driver, History } from './features/driver/Driver'
import { Station, Repair } from './features/operations/Operations'

import { Cases, Inventory } from './Lists'
import './styles.css'

function RouteError() {
  const error = useRouteError()
  return (
    <main className="p-10">
      <h1>
        {isRouteErrorResponse(error) && error.status === 404
          ? 'Page not found'
          : 'Could not load this view'}
      </h1>
      <Link className="btn mt-4" to="/">
        Return home
      </Link>
    </main>
  )
}
if (
  location.protocol !== 'file:' &&
  location.pathname === '/' &&
  (/[?&](code|error)=/.test(location.search) || location.hash.startsWith('#error='))
)
  history.replaceState(null, '', '/pilot' + location.search + location.hash)
const createRouter = location.protocol === 'file:' ? createHashRouter : createBrowserRouter
const router = createRouter([
  {
    hydrateFallbackElement: (
      <div role="status" className="skeleton">
        Loading TRYTrack…
      </div>
    ),
    element: <App />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <PublicView /> },
      { path: '/login', element: <PublicView login /> },
      { path: '/pilot', lazy: async () => ({ Component: (await import('./Pilot')).default }) },
      {
        element: <Shell />,
        children: [
          { path: '/driver', element: <Driver /> },
          { path: '/history', element: <History /> },
          { path: '/station', element: <Station /> },
          { path: '/repair', element: <Repair /> },
          {
            path: '/admin',
            lazy: async () => ({ Component: (await import('./features/admin/Admin')).default }),
          },
          {
            path: '/review/:id?',
            lazy: async () => ({ Component: (await import('./features/custody/Review')).Review }),
          },
          {
            path: '/passport/:id?',
            lazy: async () => ({ Component: (await import('./features/custody/Review')).Passport }),
          },
          { path: '/cases', element: <Cases /> },
          { path: '/inventory', element: <Inventory /> },
        ],
      },
    ],
  },
])
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <RouterProvider router={router} />
  </MotionConfig>,
)
