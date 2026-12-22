import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './features/auth/AuthContext'
import { ChatProvider } from './features/chat/ChatContext'
import { I18nProvider } from './lib/i18n'
import { ThemeProvider } from './lib/theme'
import { ToastProvider } from './components/Toast'
import RequireStudent from './features/auth/RequireStudent'
import Layout from './components/Layout'
import Home from './pages/Home'
import ProductDetails from './pages/ProductDetails'
import Sell from './pages/Sell'
import MyListings from './pages/MyListings'
import EditListing from './pages/EditListing'
import Inbox from './pages/Inbox'
import Chat from './pages/Chat'
import Admin from './pages/Admin'
import About from './pages/About'
import Privacy from './pages/Privacy'
import Account from './pages/Account'

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <ChatProvider>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/products/:id" element={<ProductDetails />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/sell" element={<RequireStudent><Sell /></RequireStudent>} />
                    <Route path="/my-listings" element={<RequireStudent><MyListings /></RequireStudent>} />
                    <Route path="/edit/:id" element={<RequireStudent><EditListing /></RequireStudent>} />
                    <Route path="/inbox" element={<RequireStudent><Inbox /></RequireStudent>} />
                    <Route path="/chat/:id" element={<RequireStudent><Chat /></RequireStudent>} />
                    <Route path="/admin" element={<RequireStudent><Admin /></RequireStudent>} />
                    <Route path="/account" element={<RequireStudent><Account /></RequireStudent>} />
                    <Route path="*" element={<p className="py-16 text-center text-sm" style={{ color: 'var(--ink2)' }}>Page not found.</p>} />
                  </Route>
                </Routes>
              </ChatProvider>
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
