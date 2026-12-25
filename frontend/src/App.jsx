import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AuthProvider from './context/AuthProvider.jsx';
import ShopProvider from './context/ShopProvider.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AdminProductsPage from './pages/AdminProductsPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ManageOrderDetailsPage from './pages/ManageOrderDetailsPage.jsx';
import ManageOrdersPage from './pages/ManageOrdersPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import OrderConfirmationPage from './pages/OrderConfirmationPage.jsx';
import OrderDetailsPage from './pages/OrderDetailsPage.jsx';
import OrderHistoryPage from './pages/OrderHistoryPage.jsx';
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
              <Route element={<ProtectedRoute allowedRoles={['Customer']} />}>
                <Route path="checkout" element={<CheckoutPage />} />
                <Route path="order-confirmation/:id" element={<OrderConfirmationPage />} />
                <Route path="orders" element={<OrderHistoryPage />} />
                <Route path="orders/:id" element={<OrderDetailsPage />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['Admin', 'Sales Person']} />}>
                <Route path="manage/orders" element={<ManageOrdersPage />} />
                <Route path="manage/orders/:id" element={<ManageOrderDetailsPage />} />
              </Route>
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
