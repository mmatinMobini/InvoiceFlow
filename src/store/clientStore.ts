import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'
import { uid } from '@/lib/utils'
import { createZustandStorage } from '@/services/storage/storageService'
import type { Client, ID } from '@/types'

/** Client payload used when creating or updating a client. */
export type ClientInput = Omit<Client, 'id' | 'createdAt'>

interface ClientStore {
  clients: Client[]
  addClient: (input: ClientInput) => Client
  updateClient: (id: ID, patch: Partial<ClientInput>) => void
  deleteClient: (id: ID) => void
  getClient: (id: ID) => Client | undefined
}

export const useClientStore = create<ClientStore>()(
  persist(
    (set, get) => ({
      clients: [],

      addClient: (input) => {
        const client: Client = {
          ...input,
          id: uid('cli'),
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ clients: [client, ...state.clients] }))
        return client
      },

      updateClient: (id, patch) =>
        set((state) => ({
          clients: state.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),

      deleteClient: (id) =>
        set((state) => ({ clients: state.clients.filter((c) => c.id !== id) })),

      getClient: (id) => get().clients.find((c) => c.id === id),
    }),
    {
      name: STORAGE_KEYS.clients,
      storage: createJSONStorage(() => createZustandStorage()),
    },
  ),
)
