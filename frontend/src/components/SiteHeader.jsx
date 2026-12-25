import { useState } from 'react';
import { Link } from 'react-router-dom';
import AnnouncementBar from './AnnouncementBar.jsx';
import useAuth from '../hooks/useAuth.js';

const navigationLinks = [
  { href: '/#featured-products', label: 'Shop' },
  { href: '/#categories', label: 'Categories' },
  { href: '/#benefits', label: 'Our promise' },
];

function SiteHeader() {
  const { isAuthenticated, isLoading, logout, user } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  function handleLogout() {
    setLogoutError('');
    try {
      logout();
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  return (
    <>
      <AnnouncementBar />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="E-Commerce Platform home">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span className="brand-name">E-Commerce<span>Platform</span></span>
          </Link>
          <nav className="main-navigation" aria-label="Main navigation">
            {navigationLinks.map(({ href, label }) => (
              <a className="nav-link" href={href} key={href}>
                {label}
              </a>
            ))}
            <Link className="nav-link" to="/products">Catalog</Link>
            {isLoading ? (
              <span className="nav-status" role="status">Checking session…</span>
            ) : isAuthenticated ? (
              <>
                <Link className="nav-link account-link" to="/account">
                  {user.fullName}
                </Link>
                {user.role === 'Admin' && (
                  <Link className="nav-link" to="/admin/products">Manage products</Link>
                )}
                <button className="header-logout" type="button" onClick={handleLogout}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="nav-link account-link" to="/login">Sign in</Link>
                <Link className="header-cta" to="/register">Join us</Link>
              </>
            )}
          </nav>
        </div>
        {logoutError && (
          <p className="header-auth-message" role="alert">
            {logoutError}
          </p>
        )}
      </header>
    </>
  );
}

export default SiteHeader;
