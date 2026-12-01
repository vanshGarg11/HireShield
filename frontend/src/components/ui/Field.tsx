import React from 'react'

interface FieldProps {
  label?: string
  htmlFor?: string
  required?: boolean
  helperText?: string
  error?: string
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}

export const Field: React.FC<FieldProps> = ({
  label,
  htmlFor,
  required,
  helperText,
  error,
  className = '',
  style,
  children
}) => {
  return (
    <div
      className={`ui-field ${className}`}
      style={{
        marginBottom: '20px',
        minWidth: 0,
        ...style
      }}
    >
      {label && (
        <label
          htmlFor={htmlFor}
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 500,
            color: 'var(--text-muted)',
            marginBottom: '6px'
          }}
        >
          {label}
          {required && <span style={{ color: 'var(--danger)', marginLeft: '4px' }}>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <div style={{ fontSize: '12px', color: 'var(--danger)', marginTop: '6px' }}>
          {error}
        </div>
      ) : helperText ? (
        <div style={{ fontSize: '12px', color: 'var(--text-subtle)', marginTop: '6px' }}>
          {helperText}
        </div>
      ) : null}
    </div>
  )
}
