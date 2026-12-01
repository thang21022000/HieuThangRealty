const { phone, projects } = window.realtyProfile;

const phoneDigits = phone.replace(/\D/g, '');
const nationalNumber = phoneDigits.startsWith('84') ? `0${phoneDigits.slice(2)}` : phoneDigits;
if (/^0\d{9}$/.test(nationalNumber)) {
  const internationalNumber = `84${nationalNumber.slice(1)}`;
  const contactLinks = {
    zalo: `https://zalo.me/${nationalNumber}`,
    whatsapp: `https://wa.me/${internationalNumber}`,
    viber: `viber://add?number=${internationalNumber}`,
    call: `tel:+${internationalNumber}`,
  };

  document.querySelector('[data-phone-number]').textContent = phone;
  for (const link of document.querySelectorAll('[data-contact-link]')) {
    link.href = contactLinks[link.dataset.contactLink];
  }
  const phoneButton = document.querySelector('#phone-contact');
  const phoneDialog = document.querySelector('#phone-dialog');
  phoneButton.hidden = false;
  phoneButton.addEventListener('click', () => phoneDialog.showModal());
  phoneDialog.addEventListener('click', (event) => {
    if (event.target === phoneDialog || event.target.closest('.phone-options a')) phoneDialog.close();
  });
  document.querySelector('#zalo-channel').hidden = false;
}

const detail = document.querySelector('#project-detail');
const detailImage = detail.querySelector('.detail-image');
const detailTitle = detail.querySelector('#detail-title');
const detailLocation = detail.querySelector('.detail-location');
const detailDescription = detail.querySelector('.detail-description');
const detailTopics = detail.querySelector('.detail-topics');
const detailContact = detail.querySelector('.detail-contact');

for (const button of document.querySelectorAll('[data-project]')) {
  button.addEventListener('click', () => {
    const card = button.closest('.project-card');
    const image = card.querySelector('img');
    const project = projects[button.dataset.project];
    detailImage.src = image.src;
    detailImage.alt = image.alt;
    detailTitle.textContent = card.querySelector('h3').textContent;
    detailLocation.textContent = card.querySelector('.location').textContent;
    detailDescription.textContent = project.description;
    detailTopics.replaceChildren(...project.topics.map((topic) => {
      const item = document.createElement('li');
      item.textContent = topic;
      return item;
    }));
    detail.showModal();
    detail.scrollTop = 0;
  });
}

detailContact.addEventListener('click', () => detail.close());

detail.addEventListener('click', (event) => {
  if (event.target === detail) detail.close();
});

const heroFeature = document.querySelector('.hero-feature');
if (heroFeature) {
  const play = heroFeature.querySelector('.hero-feature-play');
  const player = heroFeature.querySelector('.hero-feature-player');
  play.hidden = false;
  play.addEventListener('click', () => {
    const content = player.content.cloneNode(true);
    const frame = content.querySelector('iframe');
    play.replaceWith(content);
    frame.focus({ preventScroll: true });
  }, { once: true });
}
