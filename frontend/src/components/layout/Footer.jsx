import { Link } from 'react-router-dom'
import { Recycle } from 'lucide-react'

function Footer() {
  return (
    <footer className="border-t-2 border-stone-900 bg-white/75 backdrop-blur-md dark:bg-slate-950/75 dark:border-slate-800 mt-12">
      <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white dark:border-stone-950">
            <Recycle className="h-4 w-4" />
          </span>
          <div>
            <span className="font-display font-bold text-stone-900 dark:text-stone-100">
              Campus<span className="text-primary-600 dark:text-primary-400">Cycle</span>
            </span>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Reuse • Share • Save • Sustain
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-stone-600 dark:text-stone-300">
          <Link to="/browse" className="hover:text-primary-600 dark:hover:text-primary-400">
            Browse Listings
          </Link>
          <Link to="/requests" className="hover:text-primary-600 dark:hover:text-primary-400">
            Requests
          </Link>
          <Link to="/create-listing" className="hover:text-primary-600 dark:hover:text-primary-400">
            Post Resource
          </Link>
          <Link to="/create-request" className="hover:text-primary-600 dark:hover:text-primary-400">
            Request Item
          </Link>
        </div>

        <p className="text-xs text-stone-500 dark:text-stone-400">
          University Student Resource Exchange
        </p>
      </div>
    </footer>
  )
}

export default Footer
