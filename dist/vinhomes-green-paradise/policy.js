(() => {
  const DAY = 86400000;
  const fixed = {18: 3, 24: 4.5, 30: 6, 36: 7.5, 48: 8.5, 60: 9};
  const uplift = {18: 3.5, 24: 8, 30: 13.5, 36: 19.5};
  const pct = (base, percent) => Math.round(base * percent / 100);
  const timestamp = value => value ? Date.parse(value + 'T00:00:00Z') : null;
  const offset = (date, days) => date === null ? null : date + days * DAY;

  function calculate(input) {
    const {group, plan, price, fee, deposit, buildGross, buildNet, loanRate, term} = input;
    const deferred = group === 'ngoc';
    const borrowing = plan === 'fixed' || plan === 'zero';
    const t = timestamp(input.signed);
    const transfer = input.transfer ? timestamp(input.transfer) : offset(t, 297);
    const handover = timestamp(input.handover);
    const c = timestamp(input.original);
    const ratio = plan === 'zero' ? uplift[term] : 0;
    const extra = plan === 'zero' ? (input.extra ?? pct(price, ratio)) : 0;
    const lastDue = deferred ? offset(t, 270) : transfer;
    const milestones = [30, 75, 135, 195, 270];
    const finish = lastDue === null || t === null ? null : Math.round((lastDue - t) / DAY);

    if (deferred && buildNet > buildGross) throw Error('Giá xây dựng chưa VAT phải nhỏ hơn hoặc bằng giá đã gồm VAT.');
    if (!deferred && ['standard', 'early', 'installment'].includes(plan) && finish !== null && finish < 195) {
      throw Error('Ngày ký chuyển nhượng đợt 25% phải từ T+195 trở đi. Hãy nhập ngày theo hồ sơ của căn.');
    }
    let discount = 0;
    if (plan === 'early') {
      if (!deferred && finish === null) throw Error('Nhập ngày ký thỏa thuận đặt cọc để tính số ngày chiết khấu của đợt 25%.');
      const weightedDays = 0.15 * (45 + 105 + 165) + 0.25 * ((deferred ? 270 : finish) - 30);
      discount = Math.round(price * 0.13 * weightedDays / 365);
    }
    const principalPrice = price + extra - discount;
    const first = pct(principalPrice, 15);
    if (first < deposit) throw Error('Tiền cọc vượt quá số tiền của đợt 15%. Hãy kiểm tra lại giá hoặc tiền cọc.');

    const rows = [];
    const add = (label, mark, date, own, bank = 0) => rows.push({label, mark, date, own, bank});
    const addT = (label, days, own, bank = 0) => add(label, 'T+' + days, offset(t, days), own, bank);
    const stage = deferred ? 'Đất và thương mại' : 'Giá trị bất động sản';
    add('Đặt cọc', 'T', t, deposit);
    addT(stage + ' · Đợt 15% sau cấn cọc', 15, first - deposit);
    if (borrowing) {
      const second = pct(principalPrice, 30) - first;
      const bank = Math.min(pct(principalPrice, loanRate), principalPrice - first - second);
      addT(stage + ' · Đợt 15% vốn tự có', 29, second);
      const additionalOwn = principalPrice - first - second - bank;
      if (additionalOwn > 0) add('Bổ sung vốn tự có', 'Trước giải ngân', null, additionalOwn);
      if (input.sampleFeeAtSigning && fee > 0) addT('Kinh phí bảo trì khi ký chuyển nhượng', 29, fee);
      addT('Ngân hàng giải ngân', deferred ? 30 : 45, 0, bank);
    } else if (plan === 'early') {
      addT(stage + ' · Đóng phần còn lại sau chiết khấu', 30, principalPrice - first);
    } else {
      let prior = first;
      milestones.forEach((days, index) => {
        const final = index === 4;
        const amount = final ? principalPrice - prior : pct(principalPrice, 15);
        prior += amount;
        const due = final ? lastDue : offset(t, days);
        const mark = final && !deferred ? 'Ký chuyển nhượng theo hồ sơ' : 'T+' + days;
        const label = stage + (final ? ' · Đợt 25%' : ' · Đợt 15%');
        if (plan === 'installment' && days === input.inst) {
          if (due === null && final && !deferred) throw Error('Nhập ngày ký chuyển nhượng để tính chiết khấu đợt 25%.');
          if (due !== null && t !== null && offset(due, -input.days) <= offset(t, 15)) {
            throw Error('Ngày đóng sớm của đợt này phải sau mốc T+15.');
          }
          if (due === null && input.days >= days - 15) throw Error('Số ngày đóng sớm phải giữ ngày thanh toán sau mốc T+15.');
          discount = Math.round(amount * 0.11 * input.days / 365);
          add(label + ' · Đóng sớm', mark + ' trừ ' + input.days + ' ngày', offset(due, -input.days), amount - discount);
        } else {
          add(label, mark, due, amount);
        }
      });
    }
    if (deferred) {
      const construction = [[540,15],[555,10],[600,15],[660,15],[720,15]];
      let paid = 0;
      for (const [days, percent] of construction) {
        const additional = days === 540 ? pct(buildNet, 5) : 0;
        const amount = pct(buildGross, percent) + additional;
        paid += amount;
        add('Xây dựng · ' + percent + '%' + (additional ? ' + khoản 5% chưa VAT' : ''), 'C+' + days, offset(c, days), amount);
      }
      add('Xây dựng còn lại và kinh phí bảo trì', 'Thông báo bàn giao', handover, buildGross - paid + fee);
    } else if (fee > 0 && !input.sampleFeeAtSigning) {
      add('Kinh phí bảo trì', 'Thông báo bàn giao', handover, fee);
    }
    if (handover !== null && rows.some(row => row.date !== null && row.date > handover)) {
      throw Error('Ngày thông báo bàn giao đang sớm hơn một đợt đóng tiền đã nhập.');
    }
    if (rows.every(row => row.date !== null)) rows.sort((a, b) => a.date - b.date);
    const own = rows.reduce((sum, row) => sum + row.own, 0);
    const bank = rows.reduce((sum, row) => sum + row.bank, 0);
    return {rows, own, bank, total: own + bank, discount, extra, ratio, interest: plan === 'fixed' ? fixed[term] : 0};
  }

  if (typeof module !== 'undefined') module.exports = calculate;
  if (typeof document === 'undefined') return;
  const form = document.querySelector('#cashflow-form');
  if (!form) return;
  const fields = form.elements;
  const root = form.closest('.cashflow');
  const result = root.querySelector('.policy-result');
  const placeholder = root.querySelector('.policy-placeholder');
  const error = form.querySelector('.cashflow-error');
  const context = form.querySelector('.policy-context');
  const number = new Intl.NumberFormat('vi-VN');
  const date = new Intl.DateTimeFormat('vi-VN', {timeZone: 'UTC'});
  const money = amount => number.format(amount) + ' ₫';
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const isoDate = value => new Date(value).toISOString().slice(0, 10);
  const samples = {
    ngoc: {unit:'VN77-25', landArea:210, buildArea:'', full:25330000000, net:23040000000, vat:2180000000, rebate:111320000, fee:110000000, buildGross:3080000000, buildNet:2800000000, signed:'2026-10-12', handover:'', extra:775343800},
    tien: {unit:'VT47A-04', landArea:189, buildArea:312.1, full:25209998528, net:22898198088, vat:2184118138, rebate:125940089, fee:127682302, buildGross:'', buildNet:'', signed:'2026-10-01', handover:'2027-07-25', extra:877172723}
  };
  const amount = name => Number(fields[name].matches('[data-money-min]') ? fields[name].value.replace(/\./g, '') : fields[name].value);
  function setAmount(field, value) {
    field.value = value === '' ? '' : number.format(value);
    field.setCustomValidity('');
  }
  function formatAmount(field) {
    const text = field.value.trim();
    const digits = text.replace(/[.\s₫đ]/gi, '');
    const value = Number(digits);
    if (text && (!/^\d+$/.test(digits) || !Number.isSafeInteger(value) || value < Number(field.dataset.moneyMin))) {
      field.setCustomValidity('Nhập số tiền nguyên hợp lệ theo đồng Việt Nam.');
      return;
    }
    let remaining = field.value.slice(field.selectionStart).replace(/\D/g, '').length;
    setAmount(field, text ? value : '');
    let caret = field.value.length;
    while (caret > 0 && remaining > 0) {
      if (/\d/.test(field.value[--caret])) remaining--;
    }
    field.setSelectionRange(caret, caret);
  }
  const isNet = () => fields.basis.value === 'net';
  const fullPrice = () => isNet() ? amount('price') + amount('vat') + amount('fee') : amount('price');
  function applySample() {
    const sample = samples[fields.sample.value];
    if (!sample) { updateFields(); preview(); return; }
    fields.group.value = fields.sample.value;
    for (const key of ['unit','landArea','buildArea']) fields[key].value = sample[key];
    fields.signed.value = today();
    fields.handover.value = sample.handover ? isoDate(timestamp(today()) + timestamp(sample.handover) - timestamp(sample.signed)) : '';
    for (const key of ['vat','rebate','fee','buildGross','buildNet']) setAmount(fields[key], sample[key]);
    setAmount(fields.price, isNet() ? sample.net : sample.full);
    setAmount(fields.deposit, 300000000);
    fields.loanRate.value = 70;
    fields.transfer.value = fields.group.value === 'tien' ? isoDate(offset(timestamp(fields.signed.value), 297)) : '';
    fields.original.value = '';
    setAmount(fields.extra, '');
    fields.term.value = '18';
    updateFields();
    preview();
  }
  let previousBasis = fields.basis.value;
  function syncBasis() {
    const net = isNet();
    if (fields.price.value && fields.price.validity.valid && fields.vat.validity.valid && fields.fee.validity.valid && previousBasis !== fields.basis.value && fields.vat.value !== '') {
      const change = amount('vat') + amount('fee');
      const equivalent = amount('price') + (net ? -change : change);
      setAmount(fields.price, equivalent > 0 ? equivalent : '');
    } else if (net && fields.vat.value === '') {
      setAmount(fields.price, '');
    }
    previousBasis = fields.basis.value;
    toggle(form.querySelector('[data-vat]'), net);
    form.querySelector('[data-price-label]').textContent = net ? 'Giá chưa VAT và bảo trì (đồng)' : 'Giá Full trước ưu đãi (đồng)';
  }

  function toggle(element, visible) {
    element.hidden = !visible;
    if (element instanceof HTMLFieldSetElement) element.disabled = !visible;
    else element.querySelector('input').disabled = !visible;
  }

  function updateFields() {
    const deferred = fields.group.value === 'ngoc';
    const plan = fields.plan.value;
    const loan = ['fixed', 'zero'].includes(plan);
    toggle(form.querySelector('[data-section="build"]'), deferred);
    toggle(form.querySelector('[data-section="loan"]'), loan);
    toggle(form.querySelector('[data-section="installment"]'), plan === 'installment');
    toggle(form.querySelector('[data-extra]'), plan === 'zero');
    toggle(form.querySelector('[data-transfer]'), !deferred && !loan);
    syncBasis();
    context.textContent = deferred ?
      'Giãn xây: Tiền đất và thương mại đóng theo lịch tính từ ngày ký thỏa thuận đặt cọc. Tiền xây dựng đóng riêng, với đợt đầu sau 540 ngày kể từ ngày ký hợp đồng mua bán gốc. Nếu chọn vay, mức tối đa 70% tính trên phần đất và thương mại đã gồm VAT.' :
      'Thô: Giá đất và giá xây dựng phần thô được gộp vào cùng một lịch thanh toán. Bảng tính tách riêng kinh phí bảo trì. Nếu chọn vay, mức tối đa 70% tính trên giá bất động sản đã gồm VAT, trước khi cộng kinh phí bảo trì.';
    const oldTerm = fields.term.value;
    const options = plan === 'zero' ? uplift : fixed;
    fields.term.replaceChildren(...Object.entries(options).map(([months, rate]) =>
      new Option(months + ' tháng · ' + (plan === 'zero' ? 'giá +' : '') + number.format(rate) + '%' + (plan === 'fixed' ? '/năm' : ''), months)));
    if (oldTerm in options) fields.term.value = oldTerm;
    const oldInst = fields.inst.value;
    fields.inst.replaceChildren(...[30, 75, 135, 195, 270].map(days =>
      new Option(days === 270 && !deferred ? 'Đợt 25% khi ký chuyển nhượng' : 'T+' + days, days)));
    if (oldInst) fields.inst.value = oldInst;
    clear();
  }

  function clear() {
    error.hidden = true;
    result.hidden = true;
    placeholder.hidden = false;
  }

  function render(data, input) {
    let running = 0;
    const construction = input.group === "ngoc" ? input.buildGross : 0;
    const baseTotal = input.full;
    const adjustedPrice = data.total - construction - input.fee;
    const compact = new Intl.NumberFormat("vi-VN", {maximumFractionDigits: 2});
    const share = amount => compact.format(100 * amount / data.total) + "% tổng thanh toán";
    const adjustment = data.discount ? "Chiết khấu " + money(data.discount) : data.extra ? "Trả thêm " + money(data.extra) : "";
    const cards = [
      ["Giá theo tiến độ thường", baseTotal, money(baseTotal)],
      [construction ? "Đất và thương mại theo phương án" : "Giá nhà theo phương án", adjustedPrice, [input.rebate ? "Ưu đãi giá " + money(input.rebate) : "", adjustment].filter(Boolean).join(" · ") || money(adjustedPrice)],
      [construction ? "Xây dựng và bảo trì" : "Kinh phí bảo trì", construction + input.fee, money(construction + input.fee)],
      ["Tổng thanh toán", data.total, money(data.total)]
    ];
    const chips = [
      ["Mã căn", fields.unit.value.trim().toUpperCase()],
      ["Quỹ căn", fields.group.selectedOptions[0].textContent],
      ["DT đất", fields.landArea.value && compact.format(fields.landArea.value) + " m²"],
      ["DT xây dựng", fields.buildArea.value && compact.format(fields.buildArea.value) + " m²"],
      ["Phương án", form.querySelector('input[name="plan"]:checked + span').textContent]
    ];
    const rows = data.rows.map(row => {
      running += row.own;
      const due = row.date === null ? row.mark : date.format(row.date) + '<br><small>' + row.mark + '</small>';
      return '<tr><th scope="row">' + row.label + '</th><td data-label="Ngày / mốc">' + due + '</td>' +
        [row.own, row.bank, running].map((value, index) => '<td class="cashflow-money" data-label="' + ['Vốn tự có', 'Ngân hàng', 'Vốn tự có lũy kế'][index] + '">' + (value ? number.format(value) : '—') + '</td>').join('') + '</tr>';
    }).join('');
    const loans = data.bank ? '<p class="source-line">' + (data.interest ?
      'Lãi tham chiếu ' + number.format(data.interest) + '%/năm trong ' + input.term + ' tháng. Bình quân tháng đầu nếu dư nợ giữ nguyên: ' + money(Math.round(data.bank * data.interest / 1200)) + '.' :
      'Lãi 0% trong ' + input.term + ' tháng nếu đáp ứng điều kiện hỗ trợ.') +
      ' Lịch bên dưới là lịch đóng tiền mua, chưa gồm lịch trả gốc, lãi và phí theo hợp đồng ngân hàng.</p>' : '';
    const assumption = input.plan === 'zero' && input.extra === null ?
      '<p class="source-line">Phần trả thêm ước tính theo ' + number.format(data.ratio) + '% giá nhập. Anh chị có thể nhập khoản thực tế đã gồm VAT để đối chiếu đúng theo hồ sơ.</p>' : '';
    result.innerHTML = '<dl class="cashflow-meta"></dl><dl class="cashflow-summary">' + cards.map(([label, amount, detail]) =>
      '<div><dt>' + label + '</dt><dd>' + compact.format(amount / 1000000000) + ' tỷ<small>' + detail + '</small></dd></div>').join('') +
      '</dl><dl class="cashflow-split"><div><dt>Khách hàng tự thanh toán</dt><dd>' + money(data.own) + '<small>' + share(data.own) +
      ' · Còn sau cọc '+ money(data.own - input.deposit) + '</small></dd></div><div><dt>Ngân hàng giải ngân</dt><dd>' + money(data.bank) +
      '<small>' + share(data.bank) + '</small></dd></div></dl>' + loans + assumption +
      '<h5 class="cashflow-schedule-title">Lịch thanh toán từng đợt</h5>' +
      '<div class="cashflow-table" role="region" aria-label="Lịch dòng tiền" tabindex="0"><table><caption>Đơn vị: đồng. Khi thiếu ngày gốc, bảng hiển thị mốc theo hợp đồng.</caption><thead><tr>' +
      ['Đợt thanh toán', 'Ngày / mốc', 'Vốn tự có', 'Ngân hàng', 'Vốn tự có lũy kế'].map(label =>
        '<th scope="col">' + label + '</th>').join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    const meta = result.querySelector(".cashflow-meta");
    for (const [label, value] of chips) {
      if (!value) continue;
      const chip = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      chip.append(term, description);
      meta.append(chip);
    }
    result.hidden = false;
    placeholder.hidden = true;
  }

  function preview(showError = false) {
    clear();
    if (!form.checkValidity()) return;
    const group = fields.group.value;
    const plan = fields.plan.value;
    const sample = samples[fields.sample.value];
    const full = fullPrice();
    const rebate = amount('rebate');
    const loanRate = amount('loanRate');
    const term = amount('term');
    const sameQuote = sample && group === fields.sample.value && full === sample.full && rebate === sample.rebate && amount('fee') === sample.fee;
    const quotedExtra = sameQuote && term === 18 && loanRate === 70 && plan === 'zero' ? sample.extra : null;
    const input = {
      group, plan, full, rebate,
      price: full - rebate - amount('fee') - (group === 'ngoc' ? amount('buildGross') : 0),
      fee: amount('fee'), deposit: amount('deposit'),
      buildGross: amount('buildGross'), buildNet: amount('buildNet'),
      extra: fields.extra.value === '' ? quotedExtra : amount('extra'),
      signed: fields.signed.value, transfer: fields.transfer.value,
      handover: fields.handover.value, original: fields.original.value,
      loanRate, term, inst: amount('inst'), days: amount('days'),
      sampleFeeAtSigning: Boolean(sameQuote && group === 'tien' && ['fixed','zero'].includes(plan))
    };
    try {
      if (input.price <= 0) throw Error('Giá còn lại sau khi trừ bảo trì, ưu đãi và phần xây phải lớn hơn 0 đồng.');
      render(calculate(input), input);
    } catch (problem) {
      if (!showError && !fields.price.value) return;
      error.textContent = problem.message;
      error.hidden = false;
    }
  }
  const settings = ['sample','group','plan','basis'];
  let previousSigned = fields.signed.value;
  form.addEventListener('input', event => {
    if (event.target.name === 'signed') {
      const old = timestamp(previousSigned), next = timestamp(fields.signed.value);
      if (old !== null && next !== null) {
        for (const key of ['transfer','handover']) if (fields[key].value) fields[key].value = isoDate(timestamp(fields[key].value) + next - old);
      }
      previousSigned = fields.signed.value;
    }
    if (event.target.matches('[data-money-min]')) formatAmount(event.target);
    if (!settings.includes(event.target.name)) preview();
  });
  form.addEventListener('change', event => {
    if (event.target.name === 'sample') { applySample(); previousSigned = fields.signed.value; return; }
    if (!settings.includes(event.target.name)) return;
    if (event.target.name === 'group' && fields.group.value !== fields.sample.value) fields.sample.value = '';
    updateFields();
    preview();
  });
  form.addEventListener('submit', event => { event.preventDefault(); preview(true); });
  applySample();
  previousSigned = fields.signed.value;
})();
