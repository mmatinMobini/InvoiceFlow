import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'
import { createZustandStorage } from '@/services/storage/storageService'

interface UiStore {
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void

  /** ISO timestamp of the last "mark all notifications read". */
  notificationsReadAt: string | null
  markNotificationsRead: () => void

  searchOpen: boolean
  setSearchOpen: (open: boolean) => void
}

export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

      notificationsReadAt: null,
      markNotificationsRead: () => set({ notificationsReadAt: new Date().toISOString() }),

      searchOpen: false,
      setSearchOpen: (open) => set({ searchOpen: open }),
    }),
    {
      name: STORAGE_KEYS.ui,
      storage: createJSONStorage(() => createZustandStorage()),
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        notificationsReadAt: state.notificationsReadAt,
      }),
    },
  ),
)
