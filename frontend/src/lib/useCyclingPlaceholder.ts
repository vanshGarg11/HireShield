import { useState, useEffect, useRef, useCallback } from 'react'

export function useCyclingPlaceholder(placeholders: string[], intervalMs = 4000) {
  const [index, setIndex] = useState(0)
  const isFocusedRef = useRef(false)

  useEffect(() => {
    if (!placeholders || placeholders.length <= 1) return
    const timer = setInterval(() => {
      if (!isFocusedRef.current) {
        setIndex((prev) => (prev + 1) % placeholders.length)
      }
    }, intervalMs)
    return () => clearInterval(timer)
  }, [placeholders, intervalMs])

  const onFocus = useCallback(() => {
    isFocusedRef.current = true
  }, [])

  const onBlur = useCallback(() => {
    isFocusedRef.current = false
  }, [])

  return {
    placeholder: placeholders[index] || '',
    onFocus,
    onBlur
  }
}
