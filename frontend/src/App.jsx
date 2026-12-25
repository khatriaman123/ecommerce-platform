import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AuthProvider from './context/AuthProvider.jsx';
import ShopProvider from './context/ShopProvider.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AdminProductsPage from './pages/AdminProductsPage.jsx';
import CartPage from './pages/CartPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProductCatalogPage from './pages/ProductCatalogPage.jsx';
import ProductDetailsPage from './pages/ProductDetailsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import { SUPPORTED_USER_ROLES } from './utils/authRoles.js';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ShopProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="forgot-password" element={<ForgotPasswordPage />} />
              <Route path="products" element={<ProductCatalogPage />} />
              <Route path="products/:id" element={<ProductDetailsPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="wishlist" element={<WishlistPage />} />
              <Route element={<ProtectedRoute allowedRoles={SUPPORTED_USER_ROLES} />}>
                <Route path="account" element={<AccountPage />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
                <Route path="admin/products" element={<AdminProductsPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </ShopProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
