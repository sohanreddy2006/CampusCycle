import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { SocketProvider } from './context/SocketContext'
import Navbar from './components/layout/Navbar'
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

function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      position="top-right"
      toastOptions={
        theme === 'dark'
          ? { style: { background: '#1f2937', color: '#f3f4f6', border: '1px solid #374151' } }
          : undefined
      }
    />
  )
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <ThemeProvider>
          <SocketProvider>
            <ThemedToaster />
            <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
              <Navbar />
              <main>
                <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/browse" element={<BrowseListings />} />
                <Route path="/create-listing" element={<CreateListing />} />
                <Route path="/listing/:id" element={<ListingDetail />} />
                <Route path="/tag/:slug" element={<TagPage />} />
                <Route path="/requests" element={<Requests />} />
                <Route path="/create-request" element={<CreateRequest />} />
                <Route path="/request/:id" element={<RequestDetail />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/messages" element={<Messages />} />
              </Routes>
            </main>
          </div>
          </SocketProvider>
        </ThemeProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
