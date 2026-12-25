export const formatDate = (date) => {
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (date) => {
  return new Date(date).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const truncateText = (text, maxLength = 100) => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

export const formatRupees = (amount) => {
  const num = Number(amount);
  if (Number.isNaN(num)) return `₹${amount ?? 0}`;
  return `₹${num.toLocaleString('en-IN')}`;
};

export const formatPrice = (price, type) => {
  if (type === 'donate') return 'Free';
  if (type === 'lend') return 'Free Lend';
  return formatRupees(price);
};

export const getTypeColor = (type) => {
  const colors = {
    sell: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    rent: 'bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/40',
    lend: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    donate: 'bg-pink-100 text-pink-900 border border-pink-300 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-500/40',
    buy: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    borrow: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  };
  return colors[type] || 'bg-stone-100 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600';
};

export const getStatusColor = (status) => {
  const colors = {
    available: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    reserved: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    sold: 'bg-stone-200 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600',
    rented: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    borrowed: 'bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/40',
    donated: 'bg-pink-100 text-pink-900 border border-pink-300 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-500/40',
    unavailable: 'bg-red-100 text-red-900 border border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40',
    removed: 'bg-red-100 text-red-900 border border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40',
    active: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    matched: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    fulfilled: 'bg-stone-200 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600',
    expired: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    completed: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    cancelled: 'bg-red-100 text-red-900 border border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40',
    pending: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    under_review: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    resolved: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    dismissed: 'bg-stone-200 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600',
    open: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    in_review: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    waiting_user: 'bg-orange-100 text-orange-900 border border-orange-300 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/40',
    waiting_action: 'bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/40',
    closed: 'bg-stone-200 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600',
  };
  return colors[status] || 'bg-stone-100 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600';
};

export const classNames = (...classes) => {
  return classes.filter(Boolean).join(' ');
};
