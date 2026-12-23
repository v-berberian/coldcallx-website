/* home.js: the homepage phone and the tutorials screen. The page reads the
   same without it: the phone shows a lead card and the list links to YouTube. */
{
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 250) : ms));

  /* ---- the phone: a recording of the real app, played once ---- */
  const root = document.body, device = document.querySelector(".device"), app = $("app"), knob = $("playback");
  let body = null, shown = calm, stopped = calm, away = false;

  /* No visible control (owner). It plays once, and again when you scroll away and
     come back. If the browser refuses to start it (Low Power Mode), the next tap
     anywhere does. The button is for keyboards and screen readers only: it
     appears when it is reached with the Tab key. */
  const label = () => { knob.textContent = app.paused ? "Play the app recording" : "Pause the app recording"; };
  const roll = () => app.play().catch(() => addEventListener("click", () => { if (!stopped) app.play().catch(() => {}); }, { once: true }));
  app.addEventListener("play", () => { root.classList.add("is-live"); body?.move("call"); label(); });
  app.addEventListener("pause", label);
  app.addEventListener("ended", () => { root.classList.remove("is-live"); body?.move("rest"); });
  knob.hidden = false;
  knob.addEventListener("click", () => { stopped = !app.paused; away = false; app.paused ? roll() : app.pause(); });

  /* The phone gets a 3D body (phone3d.js). It arrives with its back to you and
     comes round in one glide; the recording starts while it is still moving.
     If the body is slow or cannot load, the flat phone appears and plays the same. */
  const body3d = new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "/phone3d.js"; s.onload = ok; s.onerror = no;
    document.head.append(s);
  }).then(() => phone3d(device, { calm, mark: "/phone-mark.png" })).then((b) => { if (!shown) b.park(); return (window.phoneBody = body = b); }).catch(() => null);
  if (!calm) new IntersectionObserver((seen, eye) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    Promise.race([body3d, wait(1900)]).then(async (b) => {
      shown = true;
      device.classList.add("is-in");
      await (b ? b.arrive() : wait(700));
      /* Plays only while at least half the phone is on screen, so nobody misses the start. */
      new IntersectionObserver((seen) => {
        const here = seen[seen.length - 1].intersectionRatio >= 0.5;
        if (!here && !app.paused) { away = true; app.pause(); }
        else if (seen[seen.length - 1].intersectionRatio === 0 && app.ended) { away = true; app.currentTime = 0; } /* rewound out of sight */
        else if (here && !stopped && app.paused && !app.ended && (away || !app.currentTime)) { away = false; roll(); }
      }, { threshold: [0, 0.5] }).observe(device.querySelector(".bezel"));
    });
  }, { threshold: 0.25 }).observe(device);

  const nav = document.querySelector(".pill"), reelBox = $("tutorials");
  const dusk = () => { const r = reelBox.getBoundingClientRect(); nav.classList.toggle("is-night", r.top < 40 && r.bottom > 40); };
  /* On phones the menu steps aside while you read down and returns as soon as you scroll up. */
  /* Only a finger or a wheel counts: following a link to a section does not. */
  let was = scrollY, byHand = false;
  ["touchmove", "wheel"].forEach((type) => addEventListener(type, () => { byHand = true; }, { passive: true }));
  addEventListener("click", () => { byHand = false; });
  const tuck = () => {
    const y = Math.max(0, scrollY), by = y - was;
    if (!byHand) { was = y; return; }
    if (Math.abs(by) < 6) return;
    nav.classList.toggle("is-away", by > 0 && y > 90);
    was = y;
  };
  addEventListener("scroll", tuck, { passive: true });
  addEventListener("scroll", dusk, { passive: true });
  addEventListener("resize", dusk);
  dusk();

  /* ---- tutorials: point at a title, the screen shows that film ----
     Until someone presses play the screen is only stills served from this
     site: no request goes to YouTube, so a visit sets nothing beyond what
     /cookies lists. Play swaps in the youtube-nocookie.com embed. */
  const screen = document.querySelector("[data-playlist]");
  const poster = screen.querySelector("button");
  const rows = [...document.querySelectorAll(".reel__list a[data-video]")];
  const list = screen.dataset.playlist;
  const stills = new Map([[rows[0].dataset.video, poster.querySelector("img")]]);
  let film = rows[0].dataset.video, playing = false;

  const still = (id) => {
    if (!stills.has(id)) {
      const img = new Image(1280, 720);
      img.alt = "";
      img.decoding = "async";
      img.onerror = () => { img.onerror = null; img.src = `/films/${id}.jpg`; };
      img.src = `/films/large/${id}.avif`;
      poster.prepend(img);
      stills.set(id, img);
    }
    return stills.get(id);
  };
  const mark = (id) => rows.forEach((r) => r.classList.toggle("is-on", r.dataset.video === id));
  const pick = (row) => {
    if (playing || !row) return;
    film = row.dataset.video;
    const next = still(film);
    mark(film);
    poster.setAttribute("aria-label", `Play ${row.firstElementChild.textContent}`);
    const id = film;
    next.decode().catch(() => {}).then(() => { if (id === film) stills.forEach((img, key) => img.classList.toggle("is-on", key === id)); });
  };
  const play = (id) => {
    const src = `https://www.youtube-nocookie.com/embed/${id}?list=${list}&autoplay=1&playsinline=1&rel=0`;
    let frame = screen.querySelector("iframe");
    if (!frame) {
      frame = document.createElement("iframe");
      frame.title = "Cold Call X tutorials";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      /* YouTube refuses to play embeds that arrive without a referrer. */
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = src;
      screen.replaceChild(frame, poster);
      playing = true;
    } else {
      frame.src = src;
    }
    mark(id);
    if (typeof gtag === "function") gtag("event", "tutorials_play", { video: id });
    return frame;
  };
  poster.addEventListener("click", () => play(film).focus());
  const reel = document.querySelector(".reel__list");
  ["pointerover", "focusin"].forEach((type) => reel.addEventListener(type, (e) => pick(e.target.closest("a"))));
  reel.addEventListener("click", (e) => {
    const row = e.target.closest("a");
    /* A modified click still opens the film on YouTube in a new tab. */
    if (!row || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const frame = play(row.dataset.video);
    screen.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    frame.focus({ preventScroll: true });
  });
  mark(film);
  /* Fetch the other stills only when the section is about to be seen. */
  new IntersectionObserver((seen, eye) => {
    if (!seen[0].isIntersecting) return;
    eye.disconnect();
    rows.forEach((r) => still(r.dataset.video));
  }, { rootMargin: "0px 0px -80px 0px" }).observe($("tutorials"));
}
