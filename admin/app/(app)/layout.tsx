import { agentLetter } from '@/lib/ui/agents'
import { Shell, type ShellNavGroup, type ShellNavItem } from '@/components/Shell'
import { PushListener } from '@/components/push/PushListener'
import { requireUser } from '@/lib/auth'
import { cmsOverview } from '@/lib/cms'
import { publicPushConfig } from '@/lib/push-config'
import { shellCounts, topBuiltinAgents } from '@/lib/ui/home'
import { logout } from '../login/actions'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const isAdmin = user.role === 'admin'
  // The website count must never take the shell down (e.g. before the CMS migration has run).
  const [counts, topAgents, websitePending] = await Promise.all([
    shellCounts(),
    isAdmin ? topBuiltinAgents(3) : Promise.resolve([]),
    cmsOverview()
      .then((sites) => sites.reduce((n, s) => n + s.pending, 0))
      .catch(() => 0),
  ])

  const top: ShellNavItem[] = [
    { href: '/', label: 'Home', icon: 'home' },
    { href: '/inbox', label: 'Inbox', icon: 'inbox', count: counts.inbox, hot: true },
    ...(isAdmin ? [{ href: '/approvals', label: 'Approvals', icon: 'approvals', count: counts.approvals, hot: true }] : []),
  ]
  const groups: ShellNavGroup[] = [
    {
      name: 'Pipeline',
      items: [
        { href: '/leads', label: 'Leads', icon: 'leads', count: counts.leads },
        { href: '/contacts', label: 'People', icon: 'contacts', count: counts.contacts },
        { href: '/organisations', label: 'Organisations', icon: 'organisations', count: counts.organisations },
        { href: '/tasks', label: 'Tasks', icon: 'tasks', count: counts.tasks },
        { href: '/calendar', label: 'Calendar', icon: 'calendar' },
        { href: '/courses', label: 'Courses', icon: 'courses' },
        { href: '/coupons', label: 'Coupons', icon: 'coupons' },
      ],
    },
    ...(isAdmin
      ? [
          {
            name: 'Agents',
            items: [...topAgents.map((a) => ({ href: `/agents/${a.key}`, label: a.name, tile: agentLetter[a.key as keyof typeof agentLetter] ?? a.name[0] })), { href: '/agents', label: 'All agents', icon: 'agents' }],
          },
        ]
      : []),
    {
      name: 'Website',
      items: [
        { href: '/website', label: 'Overview', icon: 'website' },
        { href: '/website/brand', label: 'TarunSpeaks', icon: 'site' },
        { href: '/website/portfolio', label: 'Tarun Makhija', icon: 'site' },
        { href: '/website/changes', label: 'Changes', icon: 'changes', count: websitePending, hot: isAdmin },
        ...(isAdmin ? [{ href: '/website/outbox', label: 'Outbox', icon: 'outbox' }] : []),
      ],
    },
    {
      name: 'Workspace',
      items: [
        { href: '/knowledge', label: 'Knowledge', icon: 'knowledge' },
        ...(isAdmin ? [{ href: '/usage', label: 'Usage', icon: 'usage' }] : []),
        // Staff see only their own notification settings there.
        { href: '/settings', label: 'Settings', icon: 'settings' },
      ],
    },
  ]
  return (
    <Shell top={top} groups={groups} user={{ name: user.name, role: user.role }} signOut={logout}>
      {children}
      <PushListener config={publicPushConfig()} />
    </Shell>
  )
}
