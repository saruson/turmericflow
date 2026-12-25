import { createContext, useContext } from 'react';

export interface ShellApi {
  openSettings: () => void;
  askLogout: () => void;
}
export const ShellCtx = createContext<ShellApi>({ openSettings: () => {}, askLogout: () => {} });
export const useShell = () => useContext(ShellCtx);
