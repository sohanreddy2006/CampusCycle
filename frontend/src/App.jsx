import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { SocketProvider } from './context/SocketContext'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Home from './pages/Home'

const Register = lazy(() => import('./pages/Register'))
const Login = lazy(() => import('./pages/Login'))
const Profile = lazy(() => import('./pages/Profile'))
const CreateListing = lazy(() => import('./pages/CreateListing'))
const ListingDetail = lazy(() => import('./pages/ListingDetail'))
const BrowseListings = lazy(() => import('./pages/BrowseListings'))
const TagPage = lazy(() => import('./pages/TagPage'))
const Requests = lazy(() => import('./pages/Requests'))
const CreateRequest = lazy(() => import('./pages/CreateRequest'))
const RequestDetail = lazy(() => import('./pages/RequestDetail'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Messages = lazy(() => import('./pages/Messages'))
const Transactions = lazy(() => import('./pages/Transactions'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const UserProfile = lazy(() => import('./pages/UserProfile'))
const Support = lazy(() => import('./pages/Support'))
const TicketDetail = lazy(() => import('./pages/TicketDetail'))

function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      position="top-right"
      toastOptions={
        theme === 'dark'
          ? { style: { background: '#1c1917', color: '#fafaf9', border: '2px solid #57534e' } }
          : { style: { background: '#ffffff', color: '#1c1917', border: '2px solid #1c1917', boxShadow: '3px 3px 0px #1c1917' } }
      }
    />
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 })
  }, [pathname])

  return null
}

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-live="polite">
      <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin" aria-hidden="true" />
      <span className="sr-only">Loading page...</span>
    </div>
  )
}

function NotFound() {
  useEffect(() => {
    document.title = 'Page not found — CampusCycle'
  }, [])

  return (
    <div className="max-w-xl mx-auto py-20 px-4 text-center">
      <div className="neo-card p-8 space-y-4">
        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-stone-900 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
          404
        </span>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Page not found</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link to="/" className="neo-btn-primary px-4 py-2 text-sm">
            Go Home
          </Link>
          <Link to="/browse" className="neo-btn-secondary px-4 py-2 text-sm">
            Browse Resources
          </Link>
        </div>
      </div>
    </div>
  )
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <AuthProvider>
        <ThemeProvider>
          <SocketProvider>
            <ThemedToaster />
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:border-2 focus:border-stone-900 focus:bg-white focus:text-stone-900 focus:shadow-neo-sm dark:focus:bg-slate-900 dark:focus:text-stone-100 dark:focus:border-slate-600"
            >
              Skip to main content
            </a>
            <div className="min-h-screen flex flex-col campus-mesh-bg text-stone-900 dark:text-stone-100">
              <Navbar />
              <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/browse" element={<BrowseListings />} />
                    <Route path="/create-listing" element={<CreateListing />} />
                    <Route path="/edit-listing/:id" element={<CreateListing />} />
                    <Route path="/listing/:id" element={<ListingDetail />} />
                    <Route path="/tag/:slug" element={<TagPage />} />
                    <Route path="/requests" element={<Requests />} />
                    <Route path="/create-request" element={<CreateRequest />} />
                    <Route path="/request/:id" element={<RequestDetail />} />
                    <Route path="/notifications" element={<Notifications />} />
                    <Route path="/messages" element={<Messages />} />
                    <Route path="/transactions" element={<Transactions />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/support" element={<Support />} />
                    <Route path="/support/:id" element={<TicketDetail />} />
                    <Route path="/user/:id" element={<UserProfile />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
            </div>
          </SocketProvider>
        </ThemeProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
