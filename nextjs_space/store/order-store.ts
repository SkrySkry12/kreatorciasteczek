'use client'

import { create } from 'zustand'

interface OrderData {
  quantity: number
  moldShape: string
  moldSurcharge: number
  totalPrice: number
  logoCloudPath: string
  /** Token uploadu dla logoCloudPath — wysyłany przy zamówieniu jako logoUploadToken. */
  logoUploadToken: string
  /** Klucz idempotencji z formularza /zamow — ten sam przy retry w checkout. */
  idempotencyKey: string
  logoFileName: string
  logoContentType: string
  notes: string
}

interface OrderStore extends OrderData {
  setOrderData: (data: Partial<OrderData>) => void
  reset: () => void
}

const initialState: OrderData = {
  quantity: 100,
  moldShape: 'kolo',
  moldSurcharge: 0,
  totalPrice: 149,
  logoCloudPath: '',
  logoUploadToken: '',
  idempotencyKey: '',
  logoFileName: '',
  logoContentType: '',
  notes: '',
}

export const useOrderStore = create<OrderStore>((set) => ({
  ...initialState,
  setOrderData: (data: Partial<OrderData>) =>
    set((state: OrderStore) => ({ ...state, ...(data ?? {}) })),
  reset: () => set(initialState),
}))
