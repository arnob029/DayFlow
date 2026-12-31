import { useEffect, useState } from 'react'

/**
 * Current time, refreshed at each minute boundary and whenever the tab becomes
 * visible again, so "today" and overdue badges roll over correctly at midnight.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      const current = new Date()
      const msToNextMinute = 60_000 - (current.getSeconds() * 1000 + current.getMilliseconds())
      timer = setTimeout(() => {
        setNow(new Date())
        schedule()
      }, msToNextMinute + 50)
    }
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }
    schedule()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return now
}
