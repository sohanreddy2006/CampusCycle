import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Plus } from 'lucide-react'
import RequestCard from '../components/requests/RequestCard'
import ErrorState from '../components/common/ErrorState'
import api from '../utils/api'
import { REQUEST_TYPES } from '../utils/constants'
import { useAuth } from '../context/AuthContext'

function Requests() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [pagination, setPagination] = useState({ totalPages: 1, currentPage: 1, total: 0 })

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    type: searchParams.get('type') || '',
  })

  useEffect(() => {
    setFilters({
      search: searchParams.get('search') || '',
      type: searchParams.get('type') || '',
    })
    fetchRequests()
  }, [searchParams])

  const fetchRequests = async () => {
    setLoading(true)
    setError(false)
    try {
      const params = Object.fromEntries(searchParams)
      const res = await api.get('/requests', { params })
      setRequests(res.data.requests)
      setPagination({
        totalPages: res.data.totalPages,
        currentPage: res.data.currentPage,
        total: res.data.total,
      })
    } catch (error) {
      console.error('Error fetching requests:', error)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams(searchParams)
    if (filters.search.trim()) {
      params.set('search', filters.search.trim())
    } else {
      params.delete('search')
    }
    params.delete('page')
    setSearchParams(params)
  }

  const handleTypeFilter = (type) => {
    const params = new URLSearchParams(searchParams)
    if (type) {
      params.set('type', type)
    } else {
      params.delete('type')
    }
    params.delete('page')
    setSearchParams(params)
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Resource Requests</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Students looking for resources they need on campus
          </p>
        </div>
        {user && (
          <Link to="/create-request" className="neo-btn-primary px-4 py-2 text-sm">
            <Plus className="h-4 w-4" />
            Create Request
          </Link>
        )}
      </div>

      {/* Search & Filters */}
      <div className="neo-card p-4 space-y-4">
        <form onSubmit={handleSearch} className="flex gap-2.5">
          <div className="relative flex-1">
            <Search className="h-5 w-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              aria-label="Search requests"
              placeholder="Search requests..."
              className="neo-input w-full pl-11 pr-4 py-2 text-sm"
            />
          </div>
          <button type="submit" className="neo-btn-primary px-4 py-2 text-sm">
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleTypeFilter('')}
            aria-pressed={!searchParams.get('type')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border-2 shadow-neo-sm dark:shadow-neo-dark-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all ${
              !searchParams.get('type')
                ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                : 'bg-white/85 backdrop-blur-sm text-stone-700 border-stone-900 hover:bg-stone-100/90 dark:bg-slate-800/80 dark:text-stone-200 dark:border-slate-700 dark:hover:bg-slate-700/90'
            }`}
          >
            All
          </button>
          {REQUEST_TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              onClick={() => handleTypeFilter(type.value)}
              aria-pressed={searchParams.get('type') === type.value}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border-2 shadow-neo-sm dark:shadow-neo-dark-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all ${
                searchParams.get('type') === type.value
                  ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                  : 'bg-white text-stone-700 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-600 dark:hover:bg-stone-700'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
        {pagination.total} {pagination.total === 1 ? 'request' : 'requests'} found
      </p>

      {/* Requests Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="neo-card p-5 animate-pulse space-y-3">
              <div className="h-4 bg-stone-200 rounded w-24 dark:bg-stone-800" />
              <div className="h-5 bg-stone-200 rounded w-3/4 dark:bg-stone-800" />
              <div className="h-4 bg-stone-200 rounded w-full dark:bg-stone-800" />
              <div className="h-8 bg-stone-200 rounded w-1/3 dark:bg-stone-800" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load requests"
          message="Check your connection and try again."
          onRetry={fetchRequests}
        />
      ) : requests.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {requests.map((request) => (
              <RequestCard key={request._id} request={request} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => {
                    const params = new URLSearchParams(searchParams)
                    params.set('page', page)
                    setSearchParams(params)
                  }}
                  className={`w-10 h-10 rounded-lg font-bold text-sm border-2 transition-all ${
                    page === Number(pagination.currentPage)
                      ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                      : 'bg-white border-stone-900 text-stone-700 hover:bg-stone-100 dark:bg-stone-800 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="neo-card text-center py-16 px-4 space-y-3">
          <Search className="h-14 w-14 text-stone-300 mx-auto dark:text-stone-600" />
          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">No requests found</h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">Be the first to create a request!</p>
        </div>
      )}
    </div>
  )
}

export default Requests
