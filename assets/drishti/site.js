const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
}
menu.onclick = () => menu.setAttribute("aria-expanded", menu.getAttribute("aria-expanded") !== "true");
nav.onclick = closeMenu;
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menu.focus();
  }
});
for (const type of ["click", "focusin"]) {
  document.addEventListener(type, event => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
  });
}

const config = window.DRISHTI;
const photos = config.gallery.filter(photo => photo.file.trim());
const product = document.querySelector(".product");
const hero = new Image();
hero.fetchPriority = "high";
const candidates = [
  { file: config.heroFile, alt: config.heroAlt },
  photos.find(photo => photo.id === config.fallbackHeroId),
  ...photos
].filter(photo => photo?.file.trim());

function loadHero() {
  const photo = candidates.shift();
  if (!photo) {
    product.hidden = true;
    return;
  }
  hero.className = photo.file === "perspective.webp" ? "frames" : "";
  hero.srcset = hero.className ? config.photoBase + "perspective-small.webp 768w, " + config.photoBase + "perspective.webp 1536w" : "";
  hero.sizes = "(max-width: 760px) 100vw, 55vw";
  hero.alt = photo.alt;
  hero.src = config.photoBase + photo.file;
}
hero.onerror = loadHero;
hero.onload = () => product.replaceChildren(hero);
loadHero();

if (!photos.length) nav.querySelector('[href="/#gallery"]').hidden = true;
const dialog = document.createElement("dialog");
dialog.setAttribute("aria-labelledby", "dialog-title");
document.body.append(dialog);
let opener;
function openDialog(title, content, trigger, mode) {
  if (dialog.open) return;
  opener = trigger;
  dialog.className = mode;
  dialog.innerHTML = `
    <div class="row">
      <h2 id="dialog-title"></h2>
      <button autofocus class="round close" aria-label="Close">×</button>
    </div>
    ${content}`;
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.showModal();
}
dialog.addEventListener("close", () => {
  dialog.replaceChildren();
  opener?.focus({preventScroll: true});
});
dialog.addEventListener("keydown", event => {
  if (event.key !== "Tab") return;
  const items = dialog.querySelectorAll("button:enabled, a[href], iframe");
  const first = items[0], last = items[items.length - 1];
  if (event.shiftKey && event.target === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault();
    first.focus();
  }
});

const film = document.querySelector(".film");
if (film) {
  film.href = "https://www.youtube.com/watch?v=" + config.youtubeId;
  film.onclick = event => {
    event.preventDefault();
    openDialog("DRISHTI Band concept film", `
      <iframe title="DRISHTI Band on YouTube" allow="autoplay; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      <a target="_blank" rel="noopener">Open on YouTube ↗ (new tab)</a>`, film, "player");
    dialog.querySelector("a").href = film.href;
    dialog.querySelector("iframe").src = "https://www.youtube-nocookie.com/embed/" + config.youtubeId + "?playsinline=1&autoplay=1";
  };
}

const gallery = document.querySelector("#gallery");
if (gallery) setupGallery();
function setupGallery() {
  const track = gallery.querySelector(".track");
  const prev = gallery.querySelector(".prev");
  const next = gallery.querySelector(".next");
  const count = gallery.querySelector(".count");
  const link = nav.querySelector('[href="/#gallery"]');
  const expand = gallery.querySelector(".expand");
  const controls = gallery.querySelector(".controls");
  expand.onclick = () => {
    const expanded = track.classList.toggle("expanded");
    expand.setAttribute("aria-expanded", expanded);
    controls.hidden = expanded;
    update();
    gallery.scrollIntoView({block: "start"});
    track.firstElementChild?.focus({preventScroll: true});
  };
  const step = () => track.children[0]?.offsetWidth + parseFloat(getComputedStyle(track).gap);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function update() {
    gallery.hidden = link.hidden = !photos.length;
    if (!photos.length) return;
    const expanded = track.classList.contains("expanded");
    expand.textContent = expanded ? "Show fewer" : "View all";
    expand.hidden = !expanded && track.scrollWidth <= track.clientWidth;
    if (expanded) {
      count.textContent = photos.length + " photos";
      return;
    }
    const max = track.scrollWidth - track.clientWidth;
    prev.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft >= max - 2;
    const start = Math.round(track.scrollLeft / step()) + 1;
    const visible = Math.round(track.clientWidth / step());
    const end = Math.min(photos.length, start + visible - 1);
    count.textContent = (start < end ? start + "–" + end : start) + " / " + photos.length;
  }
  function move(direction) {
    track.scrollBy({left: direction * step(), behavior: motion.matches ? "instant" : "smooth"});
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  track.onscroll = update;
  new ResizeObserver(update).observe(track);
  track.onkeydown = event => {
    const delta = keyDirection(event);
    if (!delta) return;
    event.preventDefault();
    const target = delta > 0 ? event.target.nextElementSibling : event.target.previousElementSibling;
    target?.focus();
  };

  function discard(photo) {
    const index = photos.indexOf(photo);
    if (index < 0) return;
    photos.splice(index, 1);
    track.children[index].remove();
    update();
    if (dialog.open && dialog.className === "viewer") {
      if (!photos.length) dialog.close();
      else if (current === photo) show(photos[Math.min(index, photos.length - 1)]);
      else show(current);
    }
  }
  for (const photo of photos) {
    const button = document.createElement("button");
    const image = new Image();
    image.loading = "lazy";
    image.alt = "";
    image.onerror = () => {
      if (image.className) {
        image.className = "";
        image.src = config.photoBase + photo.file;
      } else discard(photo);
    };
    if (photo.preview) image.className = "detail";
    image.src = config.photoBase + (photo.preview || photo.file);
    button.setAttribute("aria-label", "Enlarge " + photo.title);
    button.append(image, photo.title);
    button.onclick = () => view(photo, button);
    track.append(button);
  }
  update();

  let current;
  function keyDirection(event) {
    return event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
  }
  function show(photo) {
    current = photo;
    const index = photos.indexOf(photo);
    const image = dialog.querySelector("img");
    image.onerror = () => discard(photo);
    image.alt = photo.alt;
    image.src = config.photoBase + photo.file;
    dialog.querySelector("h2").textContent = photo.title;
    dialog.querySelector("span").textContent = (index + 1) + " / " + photos.length;
    dialog.querySelector(".prev").disabled = index === 0;
    dialog.querySelector(".next").disabled = index === photos.length - 1;
  }
  function advance(delta) {
    const photo = photos[photos.indexOf(current) + delta];
    if (!photo) return;
    const focused = document.activeElement;
    show(photo);
    if (focused.disabled) dialog.querySelector(".controls button:enabled")?.focus();
  }
  dialog.addEventListener("keydown", event => {
    if (dialog.className === "viewer" && keyDirection(event)) advance(keyDirection(event));
  });
  function view(photo, button) {
    openDialog(photo.title, `
      <img alt="">
      <div class="row">
        <span aria-live="polite"></span>
        <div class="controls"><button class="round prev" aria-label="Previous photo"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></button>
        <button class="round next" aria-label="Next photo"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></button></div>
      </div>`, button, "viewer");
    dialog.querySelector(".prev").onclick = () => advance(-1);
    dialog.querySelector(".next").onclick = () => advance(1);
    let start;
    dialog.ontouchstart = event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    };
    dialog.ontouchend = event => {
      if (!start || dialog.className !== "viewer") return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) advance(-Math.sign(dx));
      start = null;
    };
    show(photo);
  }
}

const formId = config.tallyFormId.trim();
let widget;
let busy = false;
function loadWidget() {
  if (!widget) {
    widget = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://tally.so/widgets/embed.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  return widget;
}

function showInterestFallback(trigger) {
  const alternate = formId
    ? '<a class="pill" target="_blank" rel="noopener noreferrer">Open form in a new tab ↗</a>'
    : '<p>This opens your email app. Sending an email won’t register you automatically.</p>';
  openDialog(formId ? "Can’t see the form?" : "Registration is being set up", `
    ${alternate}
    <a class="email">Email ZCM Labs</a>`, trigger, "registration");
  dialog.querySelector(".email").href = trigger.href;
  if (formId) dialog.querySelector(".pill").href = "https://tally.so/r/" + encodeURIComponent(formId);
}

async function showInterest(event) {
  event.preventDefault();
  if (busy || dialog.open) return;
  const trigger = event.currentTarget;
  if (!formId) return showInterestFallback(trigger);
  busy = true;
  trigger.setAttribute("aria-busy", "true");
  let timer;
  try {
    await Promise.race([
      loadWidget(),
      new Promise((_, reject) => { timer = setTimeout(reject, 8000); })
    ]);
    if (dialog.open) {
      busy = false;
      return;
    }
    const close = document.createElement("button");
    close.className = "round form-close";
    close.setAttribute("aria-label", "Close interest form");
    close.textContent = "×";
    close.onclick = event => {
      event.stopPropagation();
      window.Tally.closePopup(formId);
    };
    const escape = event => {
      if (event.key === "Escape") close.click();
    };
    const background = document.querySelectorAll("body > :is(header,main,footer,.skip)");
    let loading;
    let focusTimer;
    window.Tally.openPopup(formId, {
      layout: "modal",
      width: 650,
      hideTitle: window.innerHeight < 640,
      onOpen() {
        clearTimeout(loading);
        // Tally autofocuses the first field just after rendering.
        // Keep the keyboard closed until the visitor chooses the input.
        focusTimer = setTimeout(() => {
          if (overlay?.contains(document.activeElement) && document.activeElement.tagName === "IFRAME") {
            close.focus({preventScroll: true});
          }
        }, 350);
      },
      onClose() {
        clearTimeout(loading);
        clearTimeout(focusTimer);
        document.removeEventListener("keydown", escape);
        close.remove();
        background.forEach(element => element.inert = false);
        busy = false;
        trigger.focus({preventScroll: true});
      }
    });
    const overlay = document.querySelector(".tally-overlay");
    if (overlay) {
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "DRISHTI Band interest form");
      overlay.setAttribute("aria-modal", "true");
      background.forEach(element => element.inert = true);
      document.addEventListener("keydown", escape);
      overlay.prepend(close);
      close.focus({preventScroll: true});
      loading = setTimeout(() => {
        close.click();
        showInterestFallback(trigger);
      }, 15000);
    }
  } catch {
    busy = false;
    if (!dialog.open) showInterestFallback(trigger);
  } finally {
    clearTimeout(timer);
    trigger.removeAttribute("aria-busy");
  }
}
document.querySelectorAll(".interest").forEach(link => link.addEventListener("click", showInterest));

if (formId) {
  const direct = document.createElement("a");
  direct.href = "https://tally.so/r/" + encodeURIComponent(formId);
  direct.target = "_blank";
  direct.rel = "noopener noreferrer";
  direct.textContent = "Open interest form in a new tab ↗";
  document.querySelector("footer .row").append(direct);
  const privacy = document.querySelector("#privacy");
  if (privacy) {
    const details = document.createElement("p");
    details.textContent = "If you join the DRISHTI Band wishlist, we collect your email through Tally and store it in a private Google Sheet for the ZCM Labs team. We use it to send launch updates. You can request deletion from both services by email.";
    privacy.append(details);
  }
}
