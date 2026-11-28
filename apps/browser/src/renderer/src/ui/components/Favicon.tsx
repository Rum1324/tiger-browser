import { useState } from 'react'
import { Icon, type IconName } from '../icons/Icon'

/**
 * A site's own favicon, full colour, on neutral paper only (rule 9). Without one (or when it fails to
 * load) a neutral glyph stands in: the globe, or the one the caller names (search, page, warn).
 */
export function Favicon({
  src,
  glyph = 'globe',
  size = 16,
}: {
  src?: string | null
  glyph?: IconName
  size?: number
}) {
  const [failed, setFailed] = useState(false)
  if (src && !failed)
    return (
      <img
        className="fav"
        src={src}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
      />
    )
  return (
    <span className="fav fav--glyph">
      <Icon name={glyph} size={size} />
    </span>
  )
}
