import { Box, Stack } from '@chakra-ui/react'
import { useEffect, useState, type ReactNode, Suspense } from 'react'
import { LuBox, LuBeaker, LuChevronLeft, LuChevronRight, LuEllipsis, LuFlame, LuLayers, LuMessageSquare, LuScrollText, LuSparkles, LuUsers, LuWarehouse } from 'react-icons/lu'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { settleWorkshop } from '../lib/sync'
import { GoApp } from '../lib/apps'
import { HeaderRight } from './UserMenu'
import { useAppDispatch, useAppSelector, useIsMaster, useIsWitch } from '../store'
import { PageLoading } from './PageLoading'
import { NoAccess } from './NoAccess'
import { WorkshopMark, WorkshopPhases } from './inkwell/WorkshopBrand'
import { InkwellButton } from './inkwell/Controls'
import './inkwell/workshop-shell.css'
import { localActions } from '../store/localSlice'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
}

const primary: NavItem[] = [
  { to: '/holders', label: 'Подсвечники', icon: <LuBox /> },
  { to: '/candles', label: 'Свечи', icon: <LuFlame /> },
  { to: '/mixes', label: 'Замесы', icon: <LuBeaker /> },
  { to: '/materials', label: 'Склад', icon: <LuWarehouse /> },
]

const secondary: NavItem[] = [
  { to: '/molds', label: 'Формы', icon: <LuLayers /> },
  { to: '/decor', label: 'Декор', icon: <LuSparkles /> },
  { to: '/people', label: 'Люди', icon: <LuUsers /> },
  { to: '/reviews', label: 'Отзывы', icon: <LuMessageSquare /> },
  { to: '/instructions', label: 'Инструкции', icon: <LuScrollText /> },
]

export const moreItems = secondary

function SideLink({ item, badge }: { item: NavItem; badge?: number }) {
  const label = badge ? `${item.label}: ${badge} непрочитанных` : item.label
  return (
    <NavLink to={item.to} className="workshop-shell__nav-link" aria-label={label} title={label}>
      <span className="workshop-shell__nav-icon" aria-hidden="true">{item.icon}</span>
      <span className="workshop-shell__nav-label">{item.label}</span>
      {!!badge && <span className="workshop-shell__badge" aria-hidden="true">{badge}</span>}
    </NavLink>
  )
}

const moreRoutes = ['/more', '/settings', '/apps', ...secondary.map((s) => s.to)]

function BottomLink({ item }: { item: NavItem }) {
  const loc = useLocation()
  const isMore = item.to === '/more' && moreRoutes.some((r) => loc.pathname.startsWith(r))
  return (
    <NavLink to={item.to} end={item.to === '/'} style={{ flex: 1 }}>
      {({ isActive }) => (
        <Stack
          align="center"
          gap="0.5"
          py="2"
          color={isActive || isMore ? 'var(--inkwell-gold)' : 'var(--inkwell-muted)'}
          fontSize="2xs"
          fontWeight="medium"
        >
          <Box fontSize="xl">{item.icon}</Box>
          {item.label}
        </Stack>
      )}
    </NavLink>
  )
}

const hasWorkshopData = (d: { molds: object; materials: object; holders: object; candles: object }) =>
  Object.keys(d.molds).length + Object.keys(d.materials).length + Object.keys(d.holders).length + Object.keys(d.candles).length > 0

export default function Layout() {
  const dispatch = useAppDispatch()
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const tick = () => { if (!document.hidden) settleWorkshop() }
    const timer = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const unread = useAppSelector((s) => Object.values(s.data.reviews).filter((r) => !r.read).length)
  const loc = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  useEffect(() => {
    // Ask the browser not to evict our IndexedDB when space runs low.
    navigator.storage?.persist?.().then((ok) => dispatch(localActions.setPersistGranted(ok)))
  }, [dispatch])

  // The workshop is for the master role. A device that already holds workshop data stays open
  // while the roles are being refreshed, so nothing jumps away on the first start after an update.
  const master = useIsMaster()
  const witch = useIsWitch()
  const hasWorkshop = useAppSelector((s) => hasWorkshopData(s.data))
  if (!master && !hasWorkshop) return witch ? <GoApp app="grimoire" /> : <NoAccess />

  return (
    <div className="inkwell workshop-shell" data-nav={collapsed ? 'collapsed' : 'expanded'}>
      <header className="workshop-shell__header">
        <div className="workshop-shell__brand">
          <WorkshopMark />
          <span>Мастерская</span>
        </div>
        <HeaderRight inkwell />
      </header>

      <nav className="workshop-shell__sidebar" id="workshop-sidebar" aria-label="Разделы Мастерской">
        <div className="workshop-shell__phases"><WorkshopPhases shell /></div>
        <Stack gap="1">
          {primary.map((item) => <SideLink key={item.to} item={item} />)}
          <Box h="1px" bg="var(--inkwell-neutral)" my="2" />
          {secondary.map((item) => <SideLink key={item.to} item={item} badge={item.to === '/reviews' ? unread : undefined} />)}
        </Stack>
        <InkwellButton
          tone="secondary"
          className="workshop-shell__collapse"
          aria-controls="workshop-sidebar"
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <LuChevronRight aria-hidden="true" /> : <LuChevronLeft aria-hidden="true" />}
          <span className="workshop-shell__nav-label">Свернуть меню</span>
        </InkwellButton>
      </nav>

      <div className="workshop-shell__main">
        {/* Keep the existing palette for legacy pages until each route moves to Inkwell. */}
        <div className="workshop-shell__legacy">
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </div>
      </div>

      <nav className="workshop-shell__bottom" aria-label="Основные разделы Мастерской">
        {[...primary, { to: '/more', label: 'Ещё', icon: <LuEllipsis /> }].map((item) => (
          <BottomLink key={item.to} item={item} />
        ))}
      </nav>
    </div>
  )
}
