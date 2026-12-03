import { useEffect, useState } from 'react'

// Returns the value only after it has stopped changing for `delay` ms.
// Used so the search box does not call the API on every key press.
export default function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
