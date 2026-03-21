'use client'

import { create } from 'zustand'

export type DrawerTab = 'overview' | 'roofiqq' | 'solarfit' | 'drivewaypro' | 'permitscope'

interface DrawerStore {
  // State
  leftDrawerOpen: boolean
  rightDrawerOpen: boolean
  activeDrawerTab: DrawerTab
  selectedPropertyId: string | null

  // Actions
  openLeftDrawer: () => void
  closeLeftDrawer: () => void
  toggleLeftDrawer: () => void
  openRightDrawer: (propertyId?: string) => void
  closeRightDrawer: () => void
  toggleRightDrawer: () => void
  setActiveTab: (tab: DrawerTab) => void
  setSelectedPropertyId: (propertyId: string | null) => void
}

export const useDrawerStore = create<DrawerStore>((set) => ({
  // Initial state
  leftDrawerOpen: false,
  rightDrawerOpen: false,
  activeDrawerTab: 'overview',
  selectedPropertyId: null,

  // Actions
  openLeftDrawer: () => set({ leftDrawerOpen: true }),

  closeLeftDrawer: () => set({ leftDrawerOpen: false }),

  toggleLeftDrawer: () => set((state) => ({ leftDrawerOpen: !state.leftDrawerOpen })),

  openRightDrawer: (propertyId?: string) =>
    set({
      rightDrawerOpen: true,
      selectedPropertyId: propertyId ?? null
    }),

  closeRightDrawer: () =>
    set({
      rightDrawerOpen: false,
      selectedPropertyId: null,
      activeDrawerTab: 'overview'
    }),

  toggleRightDrawer: () =>
    set((state) => ({
      rightDrawerOpen: !state.rightDrawerOpen,
      selectedPropertyId: state.rightDrawerOpen ? null : state.selectedPropertyId
    })),

  setActiveTab: (tab) => set({ activeDrawerTab: tab }),

  setSelectedPropertyId: (propertyId) => set({ selectedPropertyId: propertyId }),
}))
