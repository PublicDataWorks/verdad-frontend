import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import Spinner from '@/components/Spinner'
import { SEARCH_PATH } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useIsAdmin } from '@/hooks/usePermission'
import { useLanguage } from '@/providers/language'

/**
 * Lets admins through to the nested routes. Everyone else goes to search with a short note. This is for a clean
 * experience only: the admin RPCs refuse non-admins on their own.
 */
const AdminRoute = () => {
  const { data: isAdmin, isLoading } = useIsAdmin()
  const { language } = useLanguage()
  const t = translations[language]
  const denied = !isLoading && isAdmin !== true

  useEffect(() => {
    if (denied) toast({ description: t.sourceAdmin.errors.adminOnly, duration: 5000 })
  }, [denied])

  if (isLoading) {
    return (
      <div className='flex h-[calc(-60px+100svh)] items-center justify-center text-sm text-muted-foreground'>
        <Spinner />
        <span>{t.sourceAdmin.checkingAccess}</span>
      </div>
    )
  }
  if (denied) return <Navigate to={SEARCH_PATH} replace />
  return <Outlet />
}

export default AdminRoute
