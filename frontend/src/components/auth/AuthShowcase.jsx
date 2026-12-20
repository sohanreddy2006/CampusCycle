import { ShieldCheck } from 'lucide-react'

const steps = [
  {
    step: '1',
    title: 'List Your Item',
    desc: 'Sell, rent, lend, or donate resources you no longer need',
    bg: 'bg-primary-600 text-white',
  },
  {
    step: '2',
    title: 'Find What You Need',
    desc: 'Search, browse by domain, or post a student request',
    bg: 'bg-amber-400 text-stone-900',
  },
  {
    step: '3',
    title: 'Connect & Exchange',
    desc: 'Chat, reserve for 3 days, and meet at campus pickup spots',
    bg: 'bg-blue-500 text-white',
  },
  {
    step: '4',
    title: 'Rate & Review',
    desc: 'Build campus trust through verified ratings and history',
    bg: 'bg-emerald-500 text-white',
  },
]

const stats = [
  { value: '500+', label: 'Students' },
  { value: '1,200+', label: 'Resources Listed' },
  { value: '800+', label: 'Exchanges' },
  { value: '₹50K+', label: 'Saved on Campus' },
]

function AuthShowcase() {
  return (
    <div className="space-y-5">
      {/* How It Works */}
      <div className="neo-card p-6 space-y-5 bg-gradient-to-br from-teal-50/80 via-white to-amber-50/70 dark:from-teal-950/25 dark:via-stone-900 dark:to-amber-950/20">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-100 text-primary-900 border border-stone-900 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Campus Exclusive
            </span>
            <h2 className="text-xl font-bold text-stone-900 mt-2 dark:text-stone-100">
              How CampusCycle Works
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {steps.map((item) => (
            <div
              key={item.step}
              className="p-3.5 rounded-xl bg-white border-2 border-stone-900 shadow-neo-sm flex items-start gap-3 dark:bg-stone-800/90 dark:border-stone-600"
            >
              <div
                className={`w-8 h-8 ${item.bg} border-2 border-stone-900 rounded-lg flex items-center justify-center font-display font-bold text-sm flex-shrink-0 dark:border-stone-950`}
              >
                {item.step}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                  {item.title}
                </h3>
                <p className="text-xs text-stone-600 mt-0.5 leading-relaxed dark:text-stone-400">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Campus Impact Stats */}
      <div className="neo-card bg-primary-600 text-white p-5 dark:bg-primary-700">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          {stats.map((stat) => (
            <div key={stat.label}>
              <div className="font-display text-2xl font-bold">{stat.value}</div>
              <div className="text-xs text-primary-100 font-medium">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default AuthShowcase
