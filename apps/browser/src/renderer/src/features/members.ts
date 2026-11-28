import { errorKey } from '@tiger/client'
import type { SpaceMember } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import { stageModal } from '../overlay/anchors'
import type { MemberRemoveProps } from '../overlay/surfaces'

/**
 * Removing a member, or leaving the Space (16b, the component sheet's remove and leave dialogs):
 * what they can no longer do and what stays. An owner removes others; everyone may leave, except the
 * last owner (the server refuses with `last_owner`, shown in the dialog). After leaving, the window
 * moves to the next Space.
 */

/** A plain e-mail check before `createInvite` (the server validates again). */
export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

/** Who may act on a member row: owners on other rows (remove), everyone on their own row (leave). */
export function memberAction(
  m: Pick<SpaceMember, 'user'>,
  meId: string | null,
  isOwner: boolean,
): 'leave' | 'remove' | null {
  if (m.user.id === meId) return 'leave'
  return isOwner ? 'remove' : null
}

/** Open the remove (or leave) dialog; resolves true once the member is out. */
export async function presentMemberRemove(s: AppServices, member: SpaceMember): Promise<boolean> {
  const space = s.client.spaces.current()
  if (!space) return false
  const me = s.client.session.store.getState().user
  const self = member.user.id === me?.id
  const items = s.client.items.store.getState().items
  const base: Omit<MemberRemoveProps, 'busy' | 'error'> = {
    name: self ? null : member.user.name,
    space: { name: space.name, hue: space.hue },
    itemCount: space.itemCount,
    theirItems: items.filter((i) => i.sharedBy.id === member.user.id).length,
  }
  let done = false
  const handle = s.overlay.open(
    'member-remove',
    { ...base, busy: false, error: null },
    stageModal(),
    {
      async onEvent(e) {
        if (e.type === 'cancel') return handle.close('closed')
        handle.update({ ...base, busy: true, error: null })
        const ok = await s.client.spaces.removeMember(member.user.id)
        if (!ok) {
          const m = s.client.spaces.store.getState().mutation
          return handle.update({
            ...base,
            busy: false,
            error: m.error ? { key: errorKey(m.error) } : { key: 'error.internal' },
          })
        }
        done = true
        handle.close('closed')
        if (self) {
          // The Space leaves this member's list; the window moves to the next one.
          await s.client.spaces.refresh()
          const list = s.client.spaces.store.getState().list.filter((x) => x.id !== space.id)
          await s.client.spaces.select(list[0]?.id ?? null)
          s.router.go({ name: 'page' })
        } else void s.client.spaces.loadDetail()
      },
    },
  )
  await handle.outcome
  return done
}

/** The member presenters bound to the current services, for components. */
export function useMemberActions() {
  const s = useServices()
  return useMemo(
    () => ({ remove: (m: SpaceMember) => presentMemberRemove(s, m) }),
    [s],
  )
}
