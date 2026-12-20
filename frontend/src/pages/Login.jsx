import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Recycle, Mail, Lock, ArrowRight, TriangleAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import AuthShowcase from '../components/auth/AuthShowcase'

function Login() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const validateForm = () => {
    const newErrors = {}

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    }

    if (!formData.password) {
      newErrors.password = 'Password is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!validateForm()) return

    setLoading(true)
    try {
      await login(formData.email, formData.password)
      toast.success('Welcome back!')
      navigate('/')
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed'
      toast.error(message)
      setErrors({ submit: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto min-h-[calc(100vh-4rem)] flex items-center py-10 px-4">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* How It Works + Stats (on left for desktop, below form on mobile) */}
        <div className="lg:col-span-7 order-2 lg:order-1">
          <AuthShowcase />
        </div>

        {/* Sign In Card */}
        <div className="lg:col-span-5 order-1 lg:order-2">
          <div className="neo-card w-full p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <Link to="/" className="inline-flex items-center gap-2.5 mb-2">
                <span className="w-10 h-10 rounded-xl bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white">
                  <Recycle className="h-6 w-6" />
                </span>
                <span className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                  Campus<span className="text-primary-600 dark:text-primary-400">Cycle</span>
                </span>
              </Link>
              <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Welcome back</h2>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Sign in to access your campus resources
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {errors.submit && (
                <div className="bg-red-50 border-2 border-red-600 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 dark:bg-red-900/20 dark:border-red-500 dark:text-red-300">
                  <TriangleAlert className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm font-medium">{errors.submit}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
                    University Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-stone-400" />
                    </div>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={`neo-input block w-full pl-10 pr-3 py-2.5 text-sm ${
                        errors.email ? 'border-red-500 focus:ring-red-500' : ''
                      }`}
                      placeholder="24eg105p24@anurag.edu.in"
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-stone-400" />
                    </div>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      value={formData.password}
                      onChange={handleChange}
                      className={`neo-input block w-full pl-10 pr-3 py-2.5 text-sm ${
                        errors.password ? 'border-red-500 focus:ring-red-500' : ''
                      }`}
                      placeholder="Enter your password"
                    />
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{errors.password}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-stone-400 rounded dark:border-stone-600 dark:bg-stone-800"
                  />
                  <span className="text-stone-600 dark:text-stone-300">Remember me</span>
                </label>

                <Link to="/forgot-password" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
                  Forgot password?
                </Link>
              </div>

              <button type="submit" disabled={loading} className="neo-btn-primary w-full py-3 px-4 text-sm">
                {loading ? (
                  <span>Signing in...</span>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-sm text-stone-600 dark:text-stone-400">
                Don't have an account?{' '}
                <Link to="/register" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
                  Register here
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
