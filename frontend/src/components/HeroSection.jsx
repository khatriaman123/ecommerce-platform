import SafeImage from './SafeImage.jsx';

function HeroSection() {
  return (
    <section className="home-hero" aria-labelledby="home-heading">
      <div className="hero-content">
        <p className="eyebrow">The everyday edit</p>
        <h1 id="home-heading">Find your next favourite thing.</h1>
        <p className="hero-copy">
          Thoughtfully chosen essentials for your home, wardrobe, and everything
          in between.
        </p>
        <div className="hero-actions">
          <a className="button-link" href="#featured-products">
            Shop now
          </a>
          <a className="text-link" href="#categories">
            Explore categories
          </a>
        </div>
        <p className="hero-note">Easy returns · Secure checkout · Made for you</p>
      </div>
      <div className="hero-visual">
        <SafeImage
          className="hero-image"
          src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=85"
          alt="A bright, carefully styled clothing boutique"
          priority
        />
        <div className="hero-image-caption">
          <span>Curated for everyday</span>
          <span>Discover the collection</span>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
