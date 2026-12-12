/** Horizontal padding of the channels main area; narrower than search's while the sidebar is open. */
export const channelsPadding = (showSidebar: boolean) =>
  showSidebar ? 'px-6 md:px-10 lg:px-16 2xl:px-40' : 'px-6 md:px-20 lg:px-40 2xl:px-80'
