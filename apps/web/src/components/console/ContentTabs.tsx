import { useLocation } from '@tanstack/react-router'
import { ImagesIcon, NewspaperIcon } from 'lucide-react'
import TabLine from '#/components/console/TabLine.tsx'

const HOME_PATH = '/console/content/home'
const PAGES = [
  { title: 'Publicaciones', icon: NewspaperIcon, to: '/console/content' },
  { title: 'Portada', icon: ImagesIcon, to: HOME_PATH },
] as const

export default function ContentTabs() {
  const isHome = useLocation({ select: ({ pathname }) => pathname.startsWith(HOME_PATH) })

  return (
    <TabLine
      items={PAGES}
      label="Secciones del contenido"
      value={isHome ? HOME_PATH : '/console/content'}
    />
  )
}
