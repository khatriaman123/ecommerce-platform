const benefits = [
  {
    number: '01',
    title: 'Secure shopping',
    description: 'Your details stay protected at every step.',
  },
  {
    number: '02',
    title: 'Fast delivery',
    description: 'Carefully packed and on its way without the wait.',
  },
  {
    number: '03',
    title: 'Easy returns',
    description: 'Changed your mind? We make it simple to send back.',
  },
  {
    number: '04',
    title: 'Here to help',
    description: 'Friendly support whenever you need a hand.',
  },
];

function BenefitsSection() {
  return (
    <section className="content-section benefits-section" id="benefits" aria-labelledby="benefits-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">The details matter</p>
          <h2 id="benefits-heading">A little more peace of mind.</h2>
        </div>
      </div>
      <div className="benefit-grid">
        {benefits.map((benefit) => (
          <article className="benefit-card" key={benefit.number}>
            <span className="benefit-number">{benefit.number}</span>
            <h3>{benefit.title}</h3>
            <p>{benefit.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default BenefitsSection;
