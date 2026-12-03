import { useEffect } from 'react'

// Gives every page its own browser tab title.
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | CloudVault` : 'CloudVault | Secure cloud storage for your files'
  }, [title])
}
