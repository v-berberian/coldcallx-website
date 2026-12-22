/* home.js: the homepage phone and the tutorials screen. The page reads the
   same without it: the phone shows its first lead and the list links to YouTube. */
{
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 250) : ms));

  /* ---- the phone: call, log the outcome, next lead ---- */
  const leads = [
    ["NY (9:58 AM)", "Tessa Lindqvist", "Harborline Supply Co", "(212) 555-0114", "tessa@example.com", "Interested", "hot"],
    ["WA (2:53 PM)", "Dario Velasquez", "Bluecrest Roofing", "(206) 555-0128", "dario@example.com", "Callback", "warm"],
    ["IL (4:53 PM)", "Miles Harlan", "Pinecrest Logistics", "(312) 555-0147", "miles@example.com", "Voicemail", ""],
    ["TX (4:54 PM)", "Nadia Ferrante", "Kettle & Bay", "(512) 555-0163", "nadia@example.com", "Interested", "hot"],
  ];
  const root = document.body, card = $("card");
  let at = 0, made = 0, busy = false, touched = false, body = null;

  const show = () => {
    const [where, name, firm, tel, mail] = leads[at];
    Object.entries({ where, name, firm, tel, mail, count: `${at + 2}/10`, outcome: "Call Outcome" }).forEach(([k, v]) => ($(k).textContent = v));
    root.classList.remove("is-logged");
  };
  /* Never wait on an animation the browser has paused (a hidden tab, low power). */
  const run = (frames, options) => Promise.race([card.animate(frames, options).finished, wait(options.duration + 200)]).catch(() => {});
  const slide = async (dir) => {
    if (!calm) await run([{ transform: "none", opacity: 1 }, { transform: `translateX(${-108 * dir}%)`, opacity: 0.4 }], { duration: 260, easing: "cubic-bezier(.5,0,.9,.4)" });
    at = (at + dir + leads.length) % leads.length;
    show();
    if (!calm) await run([{ transform: `translateX(${108 * dir}%)`, opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "cubic-bezier(.22,1,.36,1)" });
  };
  const call = async () => {
    if (busy) return;
    busy = true;
    root.classList.remove("is-ready");
    root.classList.add("is-live");
    body?.move("call");
    const length = 41 + at * 17, t0 = performance.now(), talk = calm ? 250 : 2300;
    const tick = setInterval(() => {
      const s = Math.round(Math.min(1, (performance.now() - t0) / talk) * length);
      $("clock").textContent = `${(s / 60) | 0}:${String(s % 60).padStart(2, "0")}`;
    }, 50);
    await wait(talk);
    clearInterval(tick);
    root.classList.remove("is-live");
    await wait(320);
    const result = leads[at][5];
    $("outcome").textContent = result;
    root.dataset.tag = leads[at][6];
    root.classList.add("is-logged");
    made += 1;
    $("made").textContent = made;
    $("ring").style.strokeDashoffset = 63 - 63 * Math.min(1, made / 10);
    await wait(1500);
    body?.move("rest");
    await slide(1);
    if (touched) $("say").textContent = `${result}. Next lead: ${leads[at][1]}.`;
    root.classList.add("is-ready");
    busy = false;
  };
  const step = async (dir) => { if (busy) return; busy = true; touched = true; await slide(dir); busy = false; };
  $("dial").addEventListener("click", () => { touched = true; call(); });
  $("next").addEventListener("click", () => step(1));
  $("prev").addEventListener("click", () => step(-1));
  /* The phone gets a 3D body (phone3d.js). It arrives with its back to you,
     comes round in one glide and the call connects while it is still moving. If the body is slow or cannot load,
     the flat phone appears instead and works the same. */
  const device = document.querySelector(".device");
  let shown = calm;
  const body3d = new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "/phone3d.js"; s.onload = ok; s.onerror = no;
    document.head.append(s);
  }).then(() => phone3d(device, { calm, mark: "/phone-mark.png" })).then((b) => { if (!shown) b.park(); return (window.phoneBody = body = b); }).catch(() => null);
  /* On a small screen the call waits until its button can be seen. */
  const inView = (el) => new Promise((go) => new IntersectionObserver((seen, eye) => {
    if (seen.some((s) => s.isIntersecting)) { eye.disconnect(); go(); }
  }, { threshold: 0.6 }).observe(el));
  if (!calm) new IntersectionObserver((seen, eye) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    Promise.race([body3d, wait(1900)]).then(async (b) => {
      shown = true;
      device.classList.add("is-in");
      await (b ? b.arrive() : wait(900));
      await inView($("dial"));
      if (!touched) call();
    });
  }, { threshold: 0.25 }).observe(device);

  const nav = document.querySelector(".pill"), reelBox = $("tutorials");
  const dusk = () => { const r = reelBox.getBoundingClientRect(); nav.classList.toggle("is-night", r.top < 40 && r.bottom > 40); };
  /* On phones the menu steps aside while you read down and returns as soon as you scroll up. */
  let was = scrollY;
  const tuck = () => {
    const y = Math.max(0, scrollY), by = y - was;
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
