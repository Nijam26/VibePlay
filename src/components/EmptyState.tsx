import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  text: string
  action?: ReactNode
  /** Drop the dashed container (for use inside an already-framed panel). */
  bare?: boolean
}

export function EmptyState({ icon, title, text, action, bare = false }: EmptyStateProps) {
  return (
    <div className={`empty${bare ? ' empty--bare' : ''}`}>
      <span className="empty__icon">{icon}</span>
      <h3 className="empty__title">{title}</h3>
      <p className="empty__text">{text}</p>
      {action}
    </div>
  )
}
