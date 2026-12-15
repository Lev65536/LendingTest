const STORAGE_KEY = "vysota_site_data_v1";

// Настройки Telegram бота для приёма заявок
const TELEGRAM_BOT_TOKEN = "";
const TELEGRAM_CHAT_ID = "";

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function getInitialData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (_) {}
  return cloneData(window.SITE_DATA || {});
}

let siteData = getInitialData();

function getByPath(obj, path) {
  return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function setByPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function textWithBreaks(raw) {
  return String(raw ?? "").replace(/\\n/g, "\n");
}

function renderMultiline(el, raw) {
  const lines = textWithBreaks(raw).split("\n");
  el.innerHTML = "";
  lines.forEach((line, idx) => {
    if (idx > 0) el.appendChild(document.createElement("br"));
    el.appendChild(document.createTextNode(line));
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMultilineHtml(raw) {
  return textWithBreaks(raw)
    .split("\n")
    .map((line) => escapeHtml(line))
    .join("<br>");
}

let editMode = false;
let toolbarEl = null;

function setLeadModalOpen(open, options = {}) {
  const modal = document.getElementById("leadModal");
  const form = document.getElementById("leadForm");
  if (!modal || !form) return;

  const isCurrentlyOpen = !modal.hidden;
  const nextOpen = options.toggle && isCurrentlyOpen ? false : Boolean(open);

  modal.hidden = !nextOpen;
  document.body.style.overflow = nextOpen ? "hidden" : "";

  if (options.service) {
    const select = document.getElementById("serviceSelect");
    if (select) {
      const hasOption = Array.from(select.options).some((opt) => opt.value === options.service);
      if (!hasOption && options.service) {
        const extraOpt = document.createElement("option");
        extraOpt.value = options.service;
        extraOpt.textContent = options.service;
        select.appendChild(extraOpt);
      }
      select.value = options.service;
    }
  }

  if (nextOpen && options.focus !== false) {
    setTimeout(() => {
      form.querySelector('input[name="name"]')?.focus();
    }, 80);
  }
}

function renderAll() {
  const d = siteData;

  document.querySelectorAll(".logo").forEach((logoEl) => {
    const mark = logoEl.querySelector(".logo-mark");
    const label = logoEl.querySelector(":scope > span:last-child");
    if (mark && d.brand) {
      mark.innerHTML = `${escapeHtml(d.brand.mark || "В")}<span>${escapeHtml(d.brand.slash || "/")}</span>`;
    }
    if (label && d.brand) {
      label.innerHTML = `${escapeHtml(d.brand.name || "ВЫСОТА")}<small>${escapeHtml(d.brand.subtitle || "")}</small>`;
    }
  });

  document.querySelectorAll('[data-bind="phone"]').forEach((el) => {
    el.textContent = d.contacts?.phoneDisplay || "+7 (999) 000-00-00";
    if (el.tagName === "A") el.href = d.contacts?.phoneHref || "tel:+79990000000";
  });

  document.querySelectorAll('[data-bind="phone-arrow"]').forEach((el) => {
    el.textContent = `${d.contacts?.phoneDisplay || "+7 (999) 000-00-00"} ↗`;
    if (el.tagName === "A") el.href = d.contacts?.phoneHref || "tel:+79990000000";
  });

  document.querySelectorAll("[data-path]").forEach((el) => {
    const path = el.dataset.path;
    const val = getByPath(d, path);
    if (val === undefined) return;

    if (el.dataset.attr === "href") {
      el.setAttribute("href", val);
      return;
    }

    if (el.tagName === "IMG") {
      el.src = val;
      if (el.dataset.altPath) {
        const altVal = getByPath(d, el.dataset.altPath);
        if (altVal) el.alt = altVal;
      }
      return;
    }

    if (el.classList.contains("kicker")) {
      const span = el.querySelector("span");
      if (span) span.textContent = val;
      return;
    }

    if (el.dataset.multiline === "1") {
      renderMultiline(el, val);
    } else {
      el.textContent = textWithBreaks(val);
    }
  });

  const pointsWrap = document.getElementById("heroPoints");
  if (pointsWrap && Array.isArray(d.hero?.stats)) {
    pointsWrap.innerHTML = d.hero.stats.map((st, idx) => `
      <div>
        <b><span data-idx="${idx}" data-field="value">${escapeHtml(st.value)}</span><span>${escapeHtml(st.suffix || "")}</span></b>
        <small data-idx="${idx}" data-field="label">${escapeHtml(st.label)}</small>
      </div>
    `).join("");
  }

  const bottomWrap = document.getElementById("heroBottom");
  if (bottomWrap && Array.isArray(d.hero?.bottomBadges)) {
    bottomWrap.innerHTML =
      d.hero.bottomBadges.map((b, i) => `<span data-badge-idx="${i}">${escapeHtml(b)}</span>`).join("") +
      `<span class="scroll" data-path="hero.scrollText">${escapeHtml(d.hero.scrollText || "ЛИСТАЙТЕ ВНИЗ ↓")}</span>`;
  }

  const serviceGrid = document.getElementById("serviceGrid");
  const serviceSelect = document.getElementById("serviceSelect");
  if (serviceGrid && Array.isArray(d.servicesSection?.items)) {
    serviceGrid.innerHTML = d.servicesSection.items.map((item, idx) => `
      <article class="service" data-service-idx="${idx}">
        <div class="s-top"><span data-sfield="num">${escapeHtml(item.num)}</span><b>↗</b></div>
        <div class="s-icon" data-sfield="icon">${escapeHtml(item.icon)}</div>
        <h3 data-sfield="title">${renderMultilineHtml(item.title)}</h3>
        <p data-sfield="desc">${escapeHtml(textWithBreaks(item.desc))}</p>
        <button type="button" data-service="${escapeHtml(item.serviceValue || textWithBreaks(item.title).replace(/\n/g, " "))}">
          <span>${escapeHtml(d.servicesSection.buttonLabel || "Обсудить услугу")}</span> <i>↗</i>
        </button>
      </article>
    `).join("");

    if (serviceSelect) {
      const currentVal = serviceSelect.value;
      const opts = d.servicesSection.items.map((it) =>
        it.serviceValue || textWithBreaks(it.title).replace(/\n/g, " ")
      );
      opts.push("Другая задача");
      serviceSelect.innerHTML =
        `<option value="">Выберите услугу</option>` +
        opts.map((o) => `<option${o === currentVal ? " selected" : ""}>${escapeHtml(o)}</option>`).join("");
    }
  }

  const aboutList = document.getElementById("aboutList");
  if (aboutList && Array.isArray(d.about?.points)) {
    aboutList.innerHTML = d.about.points.map((pt, idx) => `
      <div data-about-idx="${idx}">
        <b data-afield="num">${escapeHtml(pt.num)}</b>
        <span>
          <strong data-afield="title">${escapeHtml(pt.title)}</strong>
          <small data-afield="desc">${escapeHtml(pt.desc)}</small>
        </span>
      </div>
    `).join("");
  }

  const workGrid = document.getElementById("workGrid") || document.querySelector("#works .work-grid");
  if (workGrid && Array.isArray(d.works?.items)) {
    workGrid.innerHTML = d.works.items.map((w, idx) => `
      <article class="work" data-work-idx="${idx}">
        <div class="work-pic ${escapeHtml(w.picClass || "")}">
          <img src="${escapeHtml(w.imageSrc)}" alt="${escapeHtml(w.imageAlt || w.title)}" data-wfield="imageSrc">
          <span data-wfield="badge">${escapeHtml(w.badge)}</span>
        </div>
        <div class="work-info">
          <small data-wfield="category">${escapeHtml(w.category)}</small>
          <h3 data-wfield="title">${escapeHtml(w.title)}</h3>
          <p data-wfield="desc">${escapeHtml(w.desc)}</p>
          <div>
            <span data-wfield="duration">${escapeHtml(w.duration)}</span>
            <span data-wfield="tag">${escapeHtml(w.tag)}</span>
          </div>
        </div>
      </article>
    `).join("");
  }

  const priceTable = document.getElementById("priceTable") || document.querySelector("#prices .price-table");
  if (priceTable && Array.isArray(d.prices?.rows)) {
    priceTable.innerHTML =
      d.prices.rows.map((r, idx) => `
        <div data-price-idx="${idx}">
          <span data-pfield="title">${escapeHtml(r.title)}</span>
          <b><span data-pfield="price">${escapeHtml(r.price)}</span> <small data-pfield="unit">${escapeHtml(r.unit)}</small></b>
        </div>
      `).join("") +
      `<div class="price-foot" data-path="prices.footnote">${escapeHtml(d.prices.footnote || "")}</div>`;
  }

  bindServiceButtons();
  syncServicesToggle();
  syncWorksCarousel();
  syncPricesToggle();
  if (editMode) enableInlineEditing();
}

function syncServicesToggle() {
  const section = document.getElementById("services");
  const grid = document.getElementById("serviceGrid");
  if (!section || !grid) return;

  const cards = Array.from(grid.querySelectorAll(".service"));
  let btn = section.querySelector(".services-toggle-btn");

  if (cards.length <= 3) {
    if (btn) btn.remove();
    section.classList.remove("is-expanded");
    return;
  }

  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "services-toggle-btn";
    btn.addEventListener("click", () => {
      const expanded = section.classList.toggle("is-expanded");
      const count = grid.querySelectorAll(".service").length;
      btn.textContent = expanded ? "Свернуть" : `Показать все (${count})`;
    });
    grid.after(btn);
  }

  const expanded = section.classList.contains("is-expanded");
  btn.textContent = expanded ? "Свернуть" : `Показать все (${cards.length})`;
}

function bindServiceButtons() {
  document.querySelectorAll("[data-service]").forEach((btn) => {
    btn.onclick = () => {
      if (editMode) return;
      setLeadModalOpen(true, { service: btn.dataset.service || "", focus: true });
    };
  });
}

function syncWorksCarousel() {
  const grid = document.getElementById("workGrid") || document.querySelector("#works .work-grid");
  if (!grid || !grid.parentElement) return;

  const cards = Array.from(grid.querySelectorAll(".work"));
  const total = cards.length;
  if (!total) return;

  let toolbar = grid.parentElement.querySelector(".works-toolbar");
  if (!toolbar) {
    toolbar = document.createElement("div");
    toolbar.className = "works-toolbar";
    toolbar.innerHTML = `
      <div class="works-counter">КЕЙСЫ: <b>01</b> / <span data-total>00</span></div>
      <div class="works-nav">
        <button type="button" data-dir="-1" aria-label="Назад">←</button>
        <button type="button" data-dir="1" aria-label="Вперёд">→</button>
      </div>
    `;
    grid.after(toolbar);

    toolbar.querySelector('[data-dir="-1"]').addEventListener("click", () => {
      const step = Math.max(280, grid.clientWidth * 0.66);
      grid.scrollBy({ left: -step, behavior: "smooth" });
    });

    toolbar.querySelector('[data-dir="1"]').addEventListener("click", () => {
      const step = Math.max(280, grid.clientWidth * 0.66);
      grid.scrollBy({ left: step, behavior: "smooth" });
    });

    grid.addEventListener(
      "scroll",
      () => {
        const currentEl = toolbar.querySelector(".works-counter b");
        const currentCards = Array.from(grid.querySelectorAll(".work"));
        if (!currentEl || !currentCards.length) return;
        const gridLeft = grid.getBoundingClientRect().left;
        let activeIdx = 0;
        let minDist = Infinity;
        currentCards.forEach((c, idx) => {
          const dist = Math.abs(c.getBoundingClientRect().left - gridLeft);
          if (dist < minDist) {
            minDist = dist;
            activeIdx = idx;
          }
        });
        currentEl.textContent = String(activeIdx + 1).padStart(2, "0");
      },
      { passive: true }
    );
  }

  const totalEl = toolbar.querySelector("[data-total]");
  if (totalEl) totalEl.textContent = String(total).padStart(2, "0");

  const navEl = toolbar.querySelector(".works-nav");
  if (navEl) navEl.style.display = total > 3 ? "flex" : "none";
}

function syncPricesToggle() {
  const section = document.querySelector("#prices");
  if (!section) return;

  const priceContainer =
    document.getElementById("priceTable") ||
    section.querySelector(".price-table") ||
    section.querySelector("table");
  if (!priceContainer) return;

  const rows = Array.from(priceContainer.children).filter(
    (el) => !el.classList.contains("price-foot") && !el.classList.contains("mobile-prices-toggle")
  );

  let btn = section.querySelector(".mobile-prices-toggle");

  if (rows.length <= 4) {
    if (btn) btn.remove();
    section.classList.remove("is-expanded");
    return;
  }

  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mobile-prices-toggle";
    btn.addEventListener("click", () => {
      const expanded = section.classList.toggle("is-expanded");
      btn.textContent = expanded ? "Свернуть" : `Показать все (${rows.length})`;
    });
    priceContainer.after(btn);
  }

  const expanded = section.classList.contains("is-expanded");
  btn.textContent = expanded ? "Свернуть" : `Показать все (${rows.length})`;
}

function initLeadFormUI() {
  document.getElementById("leadOpenBtn")?.addEventListener("click", () => {
    setLeadModalOpen(true, { focus: true });
  });

  document.getElementById("leadCloseBtn")?.addEventListener("click", () => {
    setLeadModalOpen(false, { focus: false });
  });

  document.getElementById("leadModalBackdrop")?.addEventListener("click", () => {
    setLeadModalOpen(false, { focus: false });
  });

  document.querySelectorAll("[data-open-lead]").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (editMode) return;
      e.preventDefault();
      setLeadModalOpen(true, { focus: true });
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const modal = document.getElementById("leadModal");
      if (modal && !modal.hidden) {
        setLeadModalOpen(false, { focus: false });
      }
    }
  });

  let floatCta = document.querySelector(".mobile-float-cta");
  if (!floatCta) {
    floatCta = document.createElement("a");
    floatCta.href = "#request";
    floatCta.className = "mobile-float-cta";
    floatCta.innerHTML = `<span>Рассчитать стоимость</span><span>→</span>`;
    floatCta.addEventListener("click", (e) => {
      e.preventDefault();
      setLeadModalOpen(true, { focus: true });
    });
    document.body.appendChild(floatCta);
  }

  function onScroll() {
    if (window.innerWidth > 768 || window.scrollY <= 360) {
      floatCta.classList.remove("is-visible");
      return;
    }
    const requestSection = document.getElementById("request");
    if (requestSection) {
      const rect = requestSection.getBoundingClientRect();
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
      if (rect.top <= window.innerHeight * 0.85 || nearBottom) {
        floatCta.classList.remove("is-visible");
        return;
      }
    }
    floatCta.classList.add("is-visible");
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();
}

function showFormStatus(type, text) {
  const statusEl = document.getElementById("success");
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.className = `form-status is-visible is-${type}`;
}

const burger = document.querySelector(".burger"), nav = document.querySelector(".nav");
burger?.addEventListener("click", () => nav.classList.toggle("open"));
nav?.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));

const phone = document.querySelector('input[name="phone"]');
phone?.addEventListener("input", () => {
  let d = phone.value.replace(/\D/g, "");
  if (d.startsWith("8")) d = "7" + d.slice(1);
  if (d && !d.startsWith("7")) d = "7" + d;
  if (d.length > 11) d = d.slice(0, 11);
  let s = "+7";
  if (d.length > 1) s += " (" + d.slice(1, 4);
  if (d.length >= 4) s += ")";
  if (d.length > 4) s += " " + d.slice(4, 7);
  if (d.length > 7) s += "-" + d.slice(7, 9);
  if (d.length > 9) s += "-" + d.slice(9, 11);
  phone.value = s;
});

document.querySelector("#leadForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');
  const data = new FormData(form);

  const name = String(data.get("name") || "").trim();
  const phoneVal = String(data.get("phone") || "").trim();
  const digits = phoneVal.replace(/\D/g, "");
  const service = String(data.get("service") || "").trim();
  const message = String(data.get("message") || "").trim();
  const agreed = Boolean(form.querySelector('input[type="checkbox"]')?.checked);

  if (!name) {
    showFormStatus("error", "Укажите ваше имя.");
    return;
  }
  if (digits.length < 11) {
    showFormStatus("error", "Введите корректный номер телефона.");
    return;
  }
  if (!agreed) {
    showFormStatus("error", "Подтвердите согласие на обработку персональных данных.");
    return;
  }

  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    showFormStatus("error", "Не указаны TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID в начале js/main.js.");
    return;
  }

  const text = [
    "Новая заявка с сайта ВЫСОТА",
    `Имя: ${name}`,
    `Телефон: ${phoneVal}`,
    `Услуга: ${service || "не выбрана"}`,
    `Комментарий: ${message || "—"}`
  ].join("\n");

  if (submitBtn) submitBtn.disabled = true;
  showFormStatus("success", "Отправляем заявку...");

  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text
      })
    });
    const result = await res.json();
    if (!res.ok || !result.ok) {
      throw new Error(result.description || "Ошибка ответа Telegram API");
    }
    showFormStatus("success", "Заявка отправлена. Свяжемся с вами в ближайшее время.");
    form.reset();
  } catch (err) {
    showFormStatus("error", `Не удалось отправить заявку: ${err.message}`);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

function createToolbar() {
  if (document.getElementById("visualEditorBar")) return;

  const bar = document.createElement("div");
  bar.id = "visualEditorBar";
  bar.style.cssText = [
    "position:fixed",
    "right:18px",
    "bottom:18px",
    "z-index:9999",
    "display:flex",
    "flex-wrap:wrap",
    "gap:8px",
    "align-items:center",
    "background:#151c22",
    "color:#fff",
    "border:1px solid #3c4752",
    "padding:10px 12px",
    "box-shadow:0 12px 30px rgba(0,0,0,.35)",
    "font-family:Manrope,Arial,sans-serif",
    "font-size:12px"
  ].join(";");

  bar.innerHTML = `
    <button type="button" id="toggleEditBtn" style="background:#f57c00;color:#182129;border:0;padding:8px 12px;font-weight:800;cursor:pointer;">Режим правки: ВКЛ/ВЫКЛ</button>
    <button type="button" id="addServiceBtn" style="display:none;background:#26313b;color:#fff;border:1px solid #495663;padding:8px 10px;font-weight:700;cursor:pointer;">+ Услуга</button>
    <button type="button" id="addWorkBtn" style="display:none;background:#26313b;color:#fff;border:1px solid #495663;padding:8px 10px;font-weight:700;cursor:pointer;">+ Кейс</button>
    <button type="button" id="addPriceBtn" style="display:none;background:#26313b;color:#fff;border:1px solid #495663;padding:8px 10px;font-weight:700;cursor:pointer;">+ Строка цены</button>
    <button type="button" id="exportDataBtn" style="display:none;background:#2e7d32;color:#fff;border:0;padding:8px 12px;font-weight:800;cursor:pointer;">Скачать data.js</button>
    <button type="button" id="resetDataBtn" style="display:none;background:transparent;color:#ffb4a2;border:1px solid #6d4642;padding:8px 10px;font-weight:700;cursor:pointer;">Сброс</button>
  `;

  document.body.appendChild(bar);
  toolbarEl = bar;

  document.getElementById("toggleEditBtn").onclick = () => {
    editMode = !editMode;
    const show = editMode ? "inline-block" : "none";
    document.getElementById("addServiceBtn").style.display = show;
    document.getElementById("addWorkBtn").style.display = show;
    document.getElementById("addPriceBtn").style.display = show;
    document.getElementById("exportDataBtn").style.display = show;
    document.getElementById("resetDataBtn").style.display = show;
    document.getElementById("toggleEditBtn").textContent = editMode ? "Завершить правку" : "Править сайт";
    if (!editMode) {
      document.querySelectorAll('[contenteditable="true"]').forEach((el) => {
        el.removeAttribute("contenteditable");
        el.style.outline = "";
        el.style.outlineOffset = "";
        el.style.cursor = "";
      });
      document.querySelectorAll("[data-path], [data-wfield]").forEach((el) => {
        el.style.outline = "";
        el.style.outlineOffset = "";
        el.style.cursor = "";
        el.onclick = null;
      });
    }
    renderAll();
  };

  document.getElementById("addServiceBtn").onclick = () => {
    const nextNum = String((siteData.servicesSection.items.length || 0) + 1).padStart(2, "0");
    siteData.servicesSection.items.push({
      num: nextNum,
      icon: "✦",
      title: "Новая услуга",
      desc: "Краткое описание новой высотной услуги и условий выполнения.",
      serviceValue: "Новая услуга"
    });
    saveAndRender();
  };

  document.getElementById("addWorkBtn").onclick = () => {
    const idx = (siteData.works.items.length || 0) + 1;
    siteData.works.items.push({
      badge: `ОБЪЕКТ / 00${idx}`,
      category: "НОВЫЙ КЕЙС",
      title: "Название выполненного объекта",
      desc: "Что сделали, на какой высоте и какой получили результат.",
      duration: "Срок — 2 дня",
      tag: "Реальный объект",
      imageSrc: "images/hero-alpinist.png",
      imageAlt: "Выполненный объект",
      picClass: ""
    });
    saveAndRender();
  };

  document.getElementById("addPriceBtn").onclick = () => {
    siteData.prices.rows.push({
      title: "Новая позиция прайса",
      price: "от 500 ₽",
      unit: "/ м²"
    });
    saveAndRender();
  };

  document.getElementById("exportDataBtn").onclick = () => {
    const fileText = "// Обновлённый файл данных сайта «ВЫСОТА»\nwindow.SITE_DATA = " + JSON.stringify(siteData, null, 2) + ";\n";
    const blob = new Blob([fileText], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "data.js";
    link.click();
    URL.revokeObjectURL(url);
  };

  document.getElementById("resetDataBtn").onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    siteData = cloneData(window.SITE_DATA || {});
    renderAll();
  };
}

function saveAndRender() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(siteData));
  } catch (_) {}
  renderAll();
}

function makeEditable(el, onCommit) {
  if (!el || el.closest("#visualEditorBar")) return;
  el.setAttribute("contenteditable", "true");
  el.style.outline = "1px dashed rgba(245, 124, 0, 0.85)";
  el.style.outlineOffset = "2px";
  el.style.cursor = "text";

  el.addEventListener("click", (ev) => {
    if (el.tagName === "A") ev.preventDefault();
  });

  el.addEventListener("blur", () => {
    onCommit(el.innerText.trim());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(siteData));
    } catch (_) {}
  }, { once: true });
}

function enableInlineEditing() {
  document.querySelectorAll("[data-path]").forEach((el) => {
    if (el.tagName === "IMG") {
      el.style.outline = "2px solid #f57c00";
      el.style.cursor = "pointer";
      el.onclick = (ev) => {
        ev.preventDefault();
        const nextSrc = prompt("Путь к картинке (например: images/object-1.jpg):", el.getAttribute("src") || "");
        if (nextSrc !== null && nextSrc.trim()) {
          setByPath(siteData, el.dataset.path, nextSrc.trim());
          saveAndRender();
        }
      };
      return;
    }
    if (el.dataset.attr === "href") {
      el.style.outline = "1px dashed rgba(245, 124, 0, 0.85)";
      el.onclick = (ev) => {
        ev.preventDefault();
        const nextUrl = prompt("Ссылка (например: https://t.me/username):", el.getAttribute("href") || "");
        if (nextUrl !== null && nextUrl.trim()) {
          setByPath(siteData, el.dataset.path, nextUrl.trim());
          saveAndRender();
        }
      };
      return;
    }
    makeEditable(el, (val) => {
      setByPath(siteData, el.dataset.path, val.replace(/\n/g, "\n"));
    });
  });

  document.querySelectorAll("#heroPoints [data-idx]").forEach((el) => {
    const idx = Number(el.dataset.idx);
    const field = el.dataset.field;
    makeEditable(el, (val) => {
      if (siteData.hero?.stats?.[idx]) siteData.hero.stats[idx][field] = val;
    });
  });

  document.querySelectorAll("#heroBottom [data-badge-idx]").forEach((el) => {
    const idx = Number(el.dataset.badgeIdx);
    makeEditable(el, (val) => {
      if (siteData.hero?.bottomBadges?.[idx] !== undefined) siteData.hero.bottomBadges[idx] = val;
    });
  });

  document.querySelectorAll(".service[data-service-idx]").forEach((card) => {
    const idx = Number(card.dataset.serviceIdx);
    card.querySelectorAll("[data-sfield]").forEach((el) => {
      const f = el.dataset.sfield;
      makeEditable(el, (val) => {
        const item = siteData.servicesSection?.items?.[idx];
        if (!item) return;
        item[f] = val.replace(/\n/g, "\n");
        if (f === "title") item.serviceValue = val.replace(/\n/g, " ");
      });
    });
  });

  document.querySelectorAll(".about-list [data-about-idx]").forEach((row) => {
    const idx = Number(row.dataset.aboutIdx);
    row.querySelectorAll("[data-afield]").forEach((el) => {
      const f = el.dataset.afield;
      makeEditable(el, (val) => {
        if (siteData.about?.points?.[idx]) siteData.about.points[idx][f] = val;
      });
    });
  });

  document.querySelectorAll(".work[data-work-idx]").forEach((card) => {
    const idx = Number(card.dataset.workIdx);
    const img = card.querySelector("img[data-wfield='imageSrc']");
    if (img) {
      img.style.outline = "2px solid #f57c00";
      img.style.cursor = "pointer";
      img.onclick = (ev) => {
        ev.preventDefault();
        const nextSrc = prompt("Путь к фото кейса (например: images/work-1.jpg):", img.getAttribute("src") || "");
        if (nextSrc !== null && nextSrc.trim()) {
          siteData.works.items[idx].imageSrc = nextSrc.trim();
          saveAndRender();
        }
      };
    }
    card.querySelectorAll("[data-wfield]").forEach((el) => {
      if (el.tagName === "IMG") return;
      const f = el.dataset.wfield;
      makeEditable(el, (val) => {
        if (siteData.works?.items?.[idx]) siteData.works.items[idx][f] = val;
      });
    });
  });

  document.querySelectorAll("#priceTable [data-price-idx]").forEach((row) => {
    const idx = Number(row.dataset.priceIdx);
    row.querySelectorAll("[data-pfield]").forEach((el) => {
      const f = el.dataset.pfield;
      makeEditable(el, (val) => {
        if (siteData.prices?.rows?.[idx]) siteData.prices.rows[idx][f] = val;
      });
    });
  });
}

renderAll();
initLeadFormUI();
createToolbar();
