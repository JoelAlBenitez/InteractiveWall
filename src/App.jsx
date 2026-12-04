import ApplicationRouter from './app/ApplicationRouter'
import { AuthProvider } from './contexts/AuthContext'

export default function App() {
  return <AuthProvider><ApplicationRouter/></AuthProvider>
}
