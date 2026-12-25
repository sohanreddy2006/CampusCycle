import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { SocketProvider } from './context/SocketContext'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Register from './pages/Register'
import Login from './pages/Login'
import Home from './pages/Home'
import Profile from './pages/Profile'
import CreateListing from './pages/CreateListing'
import ListingDetail from './pages/ListingDetail'
import BrowseListings from './pages/BrowseListings'
import TagPage from './pages/TagPage'
import Requests from './pages/Requests'
import CreateRequest from './pages/CreateRequest'
import RequestDetail from './pages/RequestDetail'
import Notifications from './pages/Notifications'
import Messages from './pages/Messages'
import Transactions from './pages/Transactions'
import Dashboard from './pages/Dashboard'
import UserProfile from './pages/UserProfile'
import Support from './pages/Support'
import TicketDetail from './pages/TicketDetail'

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

function NotFound() {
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
      <AuthProvider>
        <ThemeProvider>
          <SocketProvider>
            <ThemedToaster />
            <div className="min-h-screen flex flex-col campus-mesh-bg text-stone-900 dark:text-stone-100">
              <Navbar />
              <main className="flex-1">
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
