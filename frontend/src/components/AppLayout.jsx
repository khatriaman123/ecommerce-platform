import { Outlet } from 'react-router-dom';
import SiteFooter from './SiteFooter.jsx';
import SiteHeader from './SiteHeader.jsx';

function AppLayout() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main id="main-content" className="main-content">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

export default AppLayout;
