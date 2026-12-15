import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './features/auth/AuthContext'
import RequireStudent from './features/auth/RequireStudent'
import Layout from './components/Layout'
import Home from './pages/Home'
import ProductDetails from './pages/ProductDetails'
import Sell from './pages/Sell'
import MyListings from './pages/MyListings'
import EditListing from './pages/EditListing'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/products/:id" element={<ProductDetails />} />
            <Route path="/sell" element={<RequireStudent><Sell /></RequireStudent>} />
            <Route path="/my-listings" element={<RequireStudent><MyListings /></RequireStudent>} />
            <Route path="/edit/:id" element={<RequireStudent><EditListing /></RequireStudent>} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}