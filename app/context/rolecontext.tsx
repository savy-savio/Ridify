import React, { createContext, useContext, useState, ReactNode } from 'react'

export type UserRole =
  | 'home'
  | 'landlord'
  | 'work'
  | 'employer'
  | 'artisan'
  | 'rentalUser'
  | 'owner'
  | null

interface RoleContextValue {
  role: UserRole
  setRole: (role: UserRole) => void
}

const RoleContext = createContext<RoleContextValue>({
  role: null,
  setRole: () => {},
})

export const RoleProvider = ({ children }: { children: ReactNode }) => {
  const [role, setRole] = useState<UserRole>(null)

  return (
    <RoleContext.Provider value={{ role, setRole }}>
      {children}
    </RoleContext.Provider>
  )
}

export const useRole = () => useContext(RoleContext)