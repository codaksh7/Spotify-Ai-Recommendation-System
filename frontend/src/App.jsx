import { useState } from 'react'
import LoginScreen from './components/LoginScreen'
import MainApp from './components/MainApp'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null)

  if (!currentUser) {
    return <LoginScreen onLogin={setCurrentUser} />
  }

  return <MainApp currentUser={currentUser} onLogout={() => setCurrentUser(null)} />
}