import { Link, NavLink } from 'react-router-dom';

const navigationLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/login', label: 'Login' },
  { to: '/register', label: 'Register' },
];

function SiteHeader() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="E-Commerce Platform home">
            <span className="brand-mark" aria-hidden="true">EP</span>
            <span>E-Commerce Platform</span>
          </Link>
          <nav className="main-navigation" aria-label="Main navigation">
            {navigationLinks.map(({ to, label, end }) => (
              <NavLink
                key={to}
                className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
                end={end}
                to={to}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
    </>
  );
}

export default SiteHeader;
