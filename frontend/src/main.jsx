import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { AuthProvider } from './auth/AuthContext.jsx'
import { FeedbackProvider } from './components/FeedbackProvider.jsx'
import AppRouter from './Router.jsx'
import './mobility.css'
import './tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <FeedbackProvider>
          <AppRouter />
        </FeedbackProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
