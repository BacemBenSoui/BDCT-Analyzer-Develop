import { create } from 'zustand';
import { SessionDetailResponses } from '@workspace/api-client-react';

interface SessionState {
  responses: Record<string, any>;
  setResponse: (indicatorId: string, value: any) => void;
  setAllResponses: (responses: Record<string, any>) => void;
  clearResponses: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  responses: {},
  setResponse: (indicatorId, value) => 
    set((state) => ({ 
      responses: { ...state.responses, [indicatorId]: value } 
    })),
  setAllResponses: (responses) => set({ responses }),
  clearResponses: () => set({ responses: {} }),
}));
