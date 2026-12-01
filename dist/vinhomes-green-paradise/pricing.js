const priceForm = document.querySelector('.price-form');
const {product, area, name: customer, phone, country} = priceForm.elements;
const status = priceForm.querySelector('.price-form-status');
const ranges = new Map([
  ['Nhà phố liền kề', ['75 đến dưới 90 m²', '90 đến dưới 100 m²', '100–125 m²']],
  ['Shophouse thương mại', ['75 đến dưới 90 m²', '90 đến dưới 100 m²', '100–125 m²']],
  ['Biệt thự song lập', ['171 đến dưới 190 m²', '190 đến dưới 210 m²', '210–307 m²']],
  ['Biệt thự đơn lập', ['300 đến dưới 450 m²', '450 đến dưới 600 m²', '600–900 m²']],
]);

function updateAreas() {
  const choices = ranges.get(product.value) ?? [];
  const prompt = !product.value ? 'Chọn loại nhà trước' : 'Chọn diện tích';
  area.replaceChildren(new Option(prompt, ''));
  if (product.value) {
    for (const choice of [...choices, 'Diện tích khác', 'Chưa xác định']) {
      area.add(new Option(choice, choice));
    }
  }
  area.disabled = !product.value;
}

product.addEventListener('change', updateAreas);
document.querySelectorAll('[data-quote-product]').forEach((link) => {
  link.addEventListener('click', () => {
    if (product.value !== link.dataset.quoteProduct) {
      product.value = link.dataset.quoteProduct;
      updateAreas();
    }
    customer.focus({ preventScroll: true });
  });
});

function resetErrors() {
  customer.setCustomValidity('');
  phone.setCustomValidity('');
  status.textContent = '';
}

priceForm.addEventListener('input', resetErrors);
country.addEventListener('change', () => {
  resetErrors();
  phone.placeholder = country.value === '84' ? 'Ví dụ 0938 380 148' : 'Nhập số điện thoại';
});

function validPhone(value, code) {
  const formatted = value.trim();
  if (!/^\+?[\d\s().-]+$/.test(formatted)) return false;
  let national = formatted.replace(/\D/g, '');
  if (formatted.startsWith('+')) {
    if (!national.startsWith(code)) return false;
    national = national.slice(code.length);
  } else if (code === '84') {
    national = national.replace(/^0/, '');
  }
  if (code === '84') return /^(?:[35789]\d{8}|2\d{9})$/.test(national);
  if (code === '1') return /^[2-9]\d{2}[2-9]\d{6}$/.test(national);
  return /^[1-9]\d{5,13}$/.test(national) && code.length + national.length <= 15;
}
priceForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if ((customer.value.match(/\p{L}/gu) ?? []).length < 2) {
    customer.setCustomValidity('Vui lòng nhập họ và tên đầy đủ.');
    customer.reportValidity();
    return;
  }
  if (!validPhone(phone.value, country.value)) {
    phone.setCustomValidity(country.value === '84' ?
      'Nhập số Việt Nam hợp lệ, ví dụ 0938 380 148 hoặc +84 938 380 148.' :
      'Nhập số hợp lệ theo mã quốc gia đã chọn. Bỏ số 0 đầu nếu đó là tiền tố gọi nội địa.');
    phone.reportValidity();
    return;
  }
  status.textContent = 'Chức năng gửi qua email đang được thiết lập. Thông tin của anh chị chưa được gửi.';
});

updateAreas();
priceForm.querySelector('button[type="submit"]').disabled = false;
