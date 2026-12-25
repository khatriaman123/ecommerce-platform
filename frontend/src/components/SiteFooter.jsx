import { Link } from 'react-router-dom';

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span className="brand-name">E-Commerce<span>Platform</span></span>
          </Link>
          <p>Thoughtful everyday finds, all in one place.</p>
        </div>
        <div className="footer-column">
          <h2>Explore</h2>
          <Link to="/products">Browse products</Link>
          <a href="/#featured-products">Featured finds</a>
          <a href="/#categories">Shop by category</a>
          <a href="/#benefits">Why shop with us</a>
        </div>
        <div className="footer-column">
          <h2>Your account</h2>
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create an account</Link>
          <a href="/#newsletter">Newsletter</a>
        </div>
        <div className="footer-column footer-note">
          <h2>A note</h2>
          <p>Made for easier browsing and better everyday discoveries.</p>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} E-Commerce Platform</p>
        <p>Thoughtfully put together.</p>
      </div>
    </footer>
  );
}

export default SiteFooter;
