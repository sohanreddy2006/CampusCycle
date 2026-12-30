import { useState, useEffect, useRef } from 'react'
import { BookOpen, Cpu, LampDesk, Bike, Layers, ChevronDown, Check } from 'lucide-react'

function getDomainIcon(name = '') {
  const lower = name.toLowerCase()
  if (lower.includes('academic') || lower.includes('book')) return BookOpen
  if (lower.includes('project') || lower.includes('electronic') || lower.includes('lab')) return Cpu
  if (lower.includes('hostel') || lower.includes('life')) return LampDesk
  if (lower.includes('sport') || lower.includes('cycle') || lower.includes('fitness')) return Bike
  return Layers
}

function DomainSelect({ domains = [], value = '', onChange, placeholder = 'Select domain', required = false, id, ariaLabel }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [])

  const selectedDomain = domains.find((d) => String(d._id) === String(value))
  const SelectedIcon = selectedDomain ? getDomainIcon(selectedDomain.name) : null

  const handleSelect = (domainId) => {
    onChange(domainId)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        id={id}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required}
        aria-label={ariaLabel || placeholder}
        className="neo-input w-full px-3.5 py-2 text-sm flex items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 min-w-0">
          {SelectedIcon ? (
            <>
              <SelectedIcon className="h-4 w-4 text-primary-600 dark:text-primary-400 flex-shrink-0" />
              <span className="truncate font-medium text-stone-900 dark:text-stone-100">{selectedDomain.name}</span>
            </>
          ) : (
            <span className="text-stone-500 dark:text-stone-400 truncate">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-stone-500 flex-shrink-0 transition-transform dark:text-stone-400 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 neo-card p-1.5 z-50 max-h-64 overflow-y-auto space-y-0.5"
        >
          {!required && (
            <li>
              <button
                type="button"
                onClick={() => handleSelect('')}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm text-left transition-colors ${
                  !value
                    ? 'bg-primary-100 text-primary-900 font-semibold dark:bg-primary-500/20 dark:text-primary-300'
                    : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{placeholder}</span>
                {!value && <Check className="h-3.5 w-3.5 flex-shrink-0" />}
              </button>
            </li>
          )}

          {domains.map((d) => {
            const Icon = getDomainIcon(d.name)
            const isSelected = String(value) === String(d._id)
            return (
              <li key={d._id}>
                <button
                  type="button"
                  onClick={() => handleSelect(d._id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm text-left transition-colors ${
                    isSelected
                      ? 'bg-primary-100 text-primary-900 font-semibold dark:bg-primary-500/20 dark:text-primary-300'
                      : 'text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 text-primary-600 dark:text-primary-400 flex-shrink-0" />
                    <span className="truncate">{d.name}</span>
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 flex-shrink-0" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default DomainSelect
