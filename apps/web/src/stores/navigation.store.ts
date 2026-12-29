import { create } from 'zustand'

interface NavigationState {
  navigating: boolean
  rscLoading: boolean
  startPath: string | null
  startNavigation: (fromPath: string) => void
  stopNavigation: () => void
  setRscLoading: (loading: boolean) => void
}

export const useNavigationStore = create<NavigationState>((set) => ({
  navigating: false,
  rscLoading: false,
  startPath: null,
  startNavigation: (fromPath) => set({ navigating: true, startPath: fromPath }),
  stopNavigation: () => set({ navigating: false, startPath: null }),
  setRscLoading: (rscLoading) => set({ rscLoading }),
}))
