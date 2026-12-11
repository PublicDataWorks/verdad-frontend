const ONBOARDING_PATH = '/onboarding'
const LOGIN_PATH = '/login'
const LOGOUT_PATH = '/logout'
const FORGET_PASSWORD_PATH = '/forget-password'
const ROOT_PATH = '/'
const BROADCAST_PATH = `${import.meta.env.VITE_BASE_URL}/broadcasts`
const RESET_PASSWORD_PATH = '/reset-password'
const AUTH_CONFIRM_PATH = '/auth/confirm'
const PUBLIC_SNIPPET_PATH = '/p/:snippetId'
const SEARCH_PATH = '/search'
const SNIPPET_DETAIL_PATH = '/snippet/:snippetId'
const SIGNUP_PATH = '/signup'
// Admin only (VER-529)
const ADMIN_SOURCES_PATH = '/admin/sources'
// Channels mode: admin-only in v1, but not under /admin so links keep working once it opens up.
const CHANNELS_PATH = '/channels'
const CHANNEL_PATH = '/channels/:channelId'
const channelPath = (channelId: string) => `${CHANNELS_PATH}/${encodeURIComponent(channelId)}`

export {
  LOGIN_PATH,
  LOGOUT_PATH,
  ROOT_PATH,
  BROADCAST_PATH,
  ONBOARDING_PATH,
  AUTH_CONFIRM_PATH,
  FORGET_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
  PUBLIC_SNIPPET_PATH,
  SEARCH_PATH,
  SNIPPET_DETAIL_PATH,
  SIGNUP_PATH,
  ADMIN_SOURCES_PATH,
  CHANNELS_PATH,
  CHANNEL_PATH,
  channelPath
}
