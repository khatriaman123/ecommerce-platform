import SafeImage from './SafeImage.jsx';

const categories = [
  {
    name: 'Electronics',
    description: 'Everyday tech, thoughtfully picked',
    imageUrl:
      'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Fashion',
    description: 'Comfort and style, all day',
    imageUrl:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Home & Living',
    description: 'Details that make a space yours',
    imageUrl:
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Accessories',
    description: 'The finishing touches',
    imageUrl:
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=85',
  },
];

function CategorySection() {
  return (
    <section className="content-section" id="categories" aria-labelledby="categories-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">A little bit of everything</p>
          <h2 id="categories-heading">Shop by category</h2>
        </div>
        <a className="text-link" href="#featured-products">
          View featured picks
        </a>
      </div>
      <div className="category-grid">
        {categories.map((category) => (
          <a
            className="category-card"
            href="#featured-products"
            key={category.name}
            aria-label={`Explore ${category.name} products`}
          >
            <SafeImage
              className="category-image"
              src={category.imageUrl}
              alt=""
            />
            <span className="category-overlay" />
            <span className="category-copy">
              <span className="category-name">{category.name}</span>
              <span className="category-description">{category.description}</span>
            </span>
            <span className="category-arrow" aria-hidden="true">→</span>
          </a>
        ))}
      </div>
    </section>
  );
}

export default CategorySection;
