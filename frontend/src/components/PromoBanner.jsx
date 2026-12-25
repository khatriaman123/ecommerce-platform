function PromoBanner() {
  return (
    <section className="promo-banner" aria-labelledby="promo-heading">
      <div className="promo-copy">
        <p className="eyebrow">A season for fresh starts</p>
        <h2 id="promo-heading">Make room for something lovely.</h2>
        <p>Explore the seasonal edit and find a little inspiration for your everyday.</p>
        <a className="button-link button-link-light" href="#featured-products">
          Explore the edit
        </a>
      </div>
      <div className="promo-mark" aria-hidden="true">
        <span>THE</span>
        <strong>GOOD<br />FINDS</strong>
        <span>COLLECTION</span>
      </div>
    </section>
  );
}

export default PromoBanner;
