import { Link } from 'react-router-dom';
import AnnouncementBar from './AnnouncementBar.jsx';

const navigationLinks = [
  { href: '/#featured-products', label: 'Shop' },
  { href: '/#categories', label: 'Categories' },
  { href: '/#benefits', label: 'Our promise' },
];

function SiteHeader() {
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
            <Link className="nav-link account-link" to="/login">Sign in</Link>
            <Link className="header-cta" to="/register">Join us</Link>
          </nav>
        </div>
      </header>
    </>
  );
}

export default SiteHeader;
