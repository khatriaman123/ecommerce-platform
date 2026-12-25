import BenefitsSection from '../components/BenefitsSection.jsx';
import CategorySection from '../components/CategorySection.jsx';
import FeaturedProducts from '../components/FeaturedProducts.jsx';
import HeroSection from '../components/HeroSection.jsx';
import NewsletterSection from '../components/NewsletterSection.jsx';
import PromoBanner from '../components/PromoBanner.jsx';

function HomePage() {
  return (
    <div className="home-page">
      <HeroSection />
      <CategorySection />
      <FeaturedProducts />
      <PromoBanner />
      <BenefitsSection />
      <NewsletterSection />
    </div>
  );
}

export default HomePage;
