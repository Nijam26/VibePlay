import type { ReactNode, SVGProps } from 'react'

type StrokeIconProps = SVGProps<SVGSVGElement> & { size?: number }

/** Shared wrapper for line icons (24px grid, currentColor, 1.8 stroke). */
function StrokeIcon({ size = 18, children, ...rest }: StrokeIconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

/** Shared wrapper for solid icons. */
function SolidIcon({ size = 18, children, ...rest }: StrokeIconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const IconPlay = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <path d="M8.2 5.4c0-1 1.1-1.6 1.9-1.1l8.3 5.3c.8.5.8 1.6 0 2.1l-8.3 5.3c-.8.5-1.9-.1-1.9-1.1V5.4z" />
  </SolidIcon>
)

export const IconPause = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <rect x="6.5" y="5" width="3.6" height="14" rx="1.2" />
    <rect x="13.9" y="5" width="3.6" height="14" rx="1.2" />
  </SolidIcon>
)

export const IconNext = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <path d="M6 6.4c0-.9 1-1.4 1.7-1l7.1 4.5c.7.4.7 1.4 0 1.9L7.7 16.2c-.7.5-1.7 0-1.7-.9V6.4z" />
    <rect x="16.4" y="5.2" width="2.6" height="13.6" rx="1.1" />
  </SolidIcon>
)

export const IconPrevious = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <path d="M18 6.4c0-.9-1-1.4-1.7-1l-7.1 4.5c-.7.4-.7 1.4 0 1.9l7.1 4.5c.7.5 1.7 0 1.7-.9V6.4z" />
    <rect x="5" y="5.2" width="2.6" height="13.6" rx="1.1" />
  </SolidIcon>
)

export const IconPlus = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M12 5v14M5 12h14" />
  </StrokeIcon>
)

export const IconTrash = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M4 7h16M10 11v6M14 11v6" />
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </StrokeIcon>
)

export const IconPencil = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M16.5 3.9a2.1 2.1 0 0 1 3 3L8.4 18l-4 1 1-4L16.5 3.9z" />
  </StrokeIcon>
)

export const IconDots = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <circle cx="12" cy="5.4" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="12" cy="18.6" r="1.7" />
  </SolidIcon>
)

export const IconClose = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </StrokeIcon>
)

export const IconCheck = (props: StrokeIconProps) => (
  <StrokeIcon {...props} strokeWidth={2.4}>
    <path d="M5 12.8l4.4 4.2L19 7.2" />
  </StrokeIcon>
)

export const IconAlert = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M12 3.7l8.6 15a1.6 1.6 0 0 1-1.4 2.4H4.8a1.6 1.6 0 0 1-1.4-2.4l8.6-15z" />
    <path d="M12 9.5v4.2" />
    <circle cx="12" cy="17.4" r="0.9" fill="currentColor" stroke="none" />
  </StrokeIcon>
)

export const IconInfo = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M12 11.2v5" />
    <circle cx="12" cy="7.9" r="0.9" fill="currentColor" stroke="none" />
  </StrokeIcon>
)

export const IconArrowLeft = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </StrokeIcon>
)

export const IconFilm = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.4" />
    <path d="M8 4.5v15M16 4.5v15M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5" />
  </StrokeIcon>
)

export const IconList = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M4 6.5h11M4 12h11M4 17.5h7" />
    <circle cx="18.6" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="18.6" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </StrokeIcon>
)

export const IconVolume = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M4 9.6h3.3L12 5.6v12.8L7.3 14.4H4z" />
    <path d="M15.6 9.4a3.6 3.6 0 0 1 0 5.2" />
    <path d="M18.2 6.9a7.2 7.2 0 0 1 0 10.2" />
  </StrokeIcon>
)

export const IconVolumeMute = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M4 9.6h3.3L12 5.6v12.8L7.3 14.4H4z" />
    <path d="M16.2 9.8l4.6 4.4M20.8 9.8l-4.6 4.4" />
  </StrokeIcon>
)

export const IconExternal = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M14 4.5h5.5V10" />
    <path d="M19.5 4.5L11.5 12.5" />
    <path d="M18 14.5v3.9a2 2 0 0 1-2 2H6.6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3.9" />
  </StrokeIcon>
)

export const IconSearch = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="M15.4 15.4L20 20" />
  </StrokeIcon>
)

export const IconLink = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M10.2 13.8a3.9 3.9 0 0 1 0-5.5l3-3a3.9 3.9 0 0 1 5.5 5.5l-1.4 1.4" />
    <path d="M13.8 10.2a3.9 3.9 0 0 1 0 5.5l-3 3a3.9 3.9 0 0 1-5.5-5.5l1.4-1.4" />
  </StrokeIcon>
)

export const IconLogo = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <path d="M8.6 5.9c0-1.1 1.2-1.8 2.2-1.2l8.6 5.4c.9.6.9 1.9 0 2.5l-8.6 5.4c-1 .6-2.2-.1-2.2-1.2V5.9z" />
  </SolidIcon>
)

export const IconExpand = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M9 4.5H4.5V9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />
  </StrokeIcon>
)

export const IconCollapse = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M4.5 9H9V4.5M19.5 9H15V4.5M15 19.5V15h4.5M9 19.5V15H4.5" />
  </StrokeIcon>
)

export const IconMonitor = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <rect x="3" y="4.5" width="18" height="12.5" rx="2.2" />
    <path d="M9 20.5h6M12 17v3.5" />
  </StrokeIcon>
)

export const IconRepeat = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M17 2l3.5 3.5L17 9" />
    <path d="M3.5 11V9a3.5 3.5 0 0 1 3.5-3.5h13.5" />
    <path d="M7 22l-3.5-3.5L7 15" />
    <path d="M20.5 13v2a3.5 3.5 0 0 1-3.5 3.5H3.5" />
  </StrokeIcon>
)

export const IconRepeatOne = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M17 2l3.5 3.5L17 9" />
    <path d="M3.5 11V9a3.5 3.5 0 0 1 3.5-3.5h13.5" />
    <path d="M7 22l-3.5-3.5L7 15" />
    <path d="M20.5 13v2a3.5 3.5 0 0 1-3.5 3.5H3.5" />
    <path d="M11.2 10.2l1.8-1.2v6" />
  </StrokeIcon>
)

export const IconShuffle = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M17 3.5l3.5 3.5L17 10.5" />
    <path d="M3.5 7h3.2c1.5 0 2.9.7 3.8 1.9l3.8 5.2c.9 1.2 2.3 1.9 3.8 1.9h1.9" />
    <path d="M17 14.5l3.5 3.5L17 21.5" />
    <path d="M3.5 17.5h3.2c1.5 0 2.9-.7 3.8-1.9l.6-.8" />
    <path d="M14.4 9.2l.6-.8c.9-1.2 2.3-1.9 3.8-1.9h1.7" />
  </StrokeIcon>
)

export const IconGrip = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <circle cx="9.2" cy="6" r="1.45" />
    <circle cx="9.2" cy="12" r="1.45" />
    <circle cx="9.2" cy="18" r="1.45" />
    <circle cx="14.8" cy="6" r="1.45" />
    <circle cx="14.8" cy="12" r="1.45" />
    <circle cx="14.8" cy="18" r="1.45" />
  </SolidIcon>
)

export const IconDownload = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M12 3.5v11" />
    <path d="M7.5 10L12 14.5 16.5 10" />
    <path d="M4.5 19.5h15" />
  </StrokeIcon>
)

export const IconUpload = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M12 14.5v-11" />
    <path d="M7.5 8L12 3.5 16.5 8" />
    <path d="M4.5 19.5h15" />
  </StrokeIcon>
)

export const IconDatabase = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <ellipse cx="12" cy="6" rx="7.5" ry="3" />
    <path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
    <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
  </StrokeIcon>
)

export const IconStar = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M12 3.6l2.63 5.33 5.87.86-4.25 4.14 1 5.85L12 17l-5.25 2.77 1-5.85L3.5 9.79l5.87-.86z" />
  </StrokeIcon>
)

export const IconStarFilled = (props: StrokeIconProps) => (
  <SolidIcon {...props}>
    <path d="M12 3.2l2.72 5.5 6.08.89-4.4 4.29 1.04 6.06L12 16.92l-5.44 2.86 1.04-6.06-4.4-4.29 6.08-.89z" />
  </SolidIcon>
)

export const IconPin = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M9 3.5h6l-1 5.5 3 3v2H7v-2l3-3z" />
    <path d="M12 14v6.5" />
  </StrokeIcon>
)

export const IconPanelLeft = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <path d="M9.5 4.5v15" />
  </StrokeIcon>
)

export const IconHelp = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M9.7 9.5a2.4 2.4 0 1 1 3.5 2.2c-.7.4-1.2.9-1.2 1.7v.3" />
    <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
  </StrokeIcon>
)

export const IconPip = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <rect x="12" y="11.5" width="6.5" height="5" rx="1.2" fill="currentColor" stroke="none" />
  </StrokeIcon>
)

export const IconQueueAdd = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M3.5 6.5h11M3.5 12h11M3.5 17.5h7" />
    <path d="M17.5 12.5v5M15 15h5" />
  </StrokeIcon>
)

export const IconSettings = (props: StrokeIconProps) => (  <StrokeIcon {...props}>
    <circle cx="12" cy="12" r="2.8" />
    <path d="M19.4 14.4a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
  </StrokeIcon>
)


export const IconChevronDown = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="m6 9.5 6 6 6-6" />
  </StrokeIcon>
)

export const IconChevronRight = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="m9.5 6 6 6-6 6" />
  </StrokeIcon>
)

export const IconChevronLeft = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="m14.5 6-6 6 6 6" />
  </StrokeIcon>
)

export const IconBookmark = (props: StrokeIconProps) => (
  <StrokeIcon {...props}>
    <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14l-6.5-4.2L5.5 19.5v-14a1 1 0 0 1 1-1z" />
  </StrokeIcon>
)