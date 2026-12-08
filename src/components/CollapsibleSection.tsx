import { useId } from 'react'
import type { ReactNode } from 'react'
import type { SectionId } from '../lib/storage'
import { useSettings } from '../state/SettingsProvider'
import { IconChevronDown } from './Icons'

interface CollapsibleSectionProps {
  id: SectionId
  title: string
  /** Shown beside the title, e.g. "12 videos". */
  meta?: string
  /** Right-aligned controls that stay visible when the section is collapsed. */
  trailing?: ReactNode
  children: ReactNode
}

/**
 * A dashboard section that can be collapsed ("dropped") by the user.
 *
 * The collapsed state is persisted in preferences, so hiding a section you never
 * use is a one-time action rather than a per-visit chore. The header stays
 * clickable and the body is unmounted when collapsed, so a long playlist grid
 * costs nothing while hidden.
 */
export function CollapsibleSection({
  id,
  title,
  meta,
  trailing,
  children,
}: CollapsibleSectionProps) {
  const { isSectionCollapsed, toggleSection } = useSettings()
  const bodyId = useId()
  const collapsed = isSectionCollapsed(id)

  return (
    <section className={`dash-section${collapsed ? ' is-collapsed' : ''}`}>
      <div className="section-head">
        <button
          type="button"
          className="section-head__toggle"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          onClick={() => toggleSection(id)}
          title={collapsed ? `Show ${title}` : `Hide ${title}`}
        >
          <span className={`section-head__chevron${collapsed ? '' : ' is-open'}`}>
            <IconChevronDown size={14} />
          </span>
          <span className="section-head__title">{title}</span>
          {meta ? <span className="section-head__meta">{meta}</span> : null}
        </button>
        <span className="section-head__rule" aria-hidden="true" />
        {trailing ? <span className="section-head__trailing">{trailing}</span> : null}
      </div>

      {collapsed ? null : <div id={bodyId}>{children}</div>}
    </section>
  )
}