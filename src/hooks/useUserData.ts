import { useEffect, useState } from 'react'
import { DEFAULT_USER_DATA, watchUserData, type UserData } from '../userData'

export const useUserData = (userId: string | null) => {
  const [userData, setUserData] = useState<UserData>(DEFAULT_USER_DATA)

  useEffect(() => {
    if (!userId) {
      setUserData(DEFAULT_USER_DATA)
      return undefined
    }
    return watchUserData(userId, setUserData)
  }, [userId])

  return userData
}
