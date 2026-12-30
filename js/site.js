// Plays only the clip closest to the middle of the screen. Every clip can be paused by hand.
const clips = [...document.querySelectorAll(".clip video")].map((video) => {
  const button = document.createElement("button");
  button.type = "button";
  video.controls = false;
  video.after(button);

  const clip = { video, button, choice: null };
  const label = () => {
    const word = video.paused ? "Play" : "Pause";
    button.textContent = word;
    button.setAttribute("aria-label", `${word}: ${video.getAttribute("aria-label")}`);
  };
  video.addEventListener("play", label);
  video.addEventListener("pause", label);
  button.addEventListener("click", () => {
    if (video.paused) {
      clips.forEach((other) => { if (other !== clip) { other.choice = null; other.video.pause(); } });
      clip.choice = "play";
      start(video);
    } else {
      clip.choice = "pause";
      video.pause();
    }
  });
  label();
  return clip;
});

const calm = matchMedia("(prefers-reduced-motion: reduce)");

function start(video) {
  video.play().catch(() => {});
}

function visibleShare(video) {
  const box = video.getBoundingClientRect();
  const strip = video.closest(".slots")?.getBoundingClientRect();
  const left = Math.max(box.left, strip ? strip.left : 0);
  const right = Math.min(box.right, strip ? strip.right : innerWidth);
  const width = Math.max(0, right - left) / box.width;
  const height = Math.max(0, Math.min(box.bottom, innerHeight) - Math.max(box.top, 0)) / box.height;
  return width * height;
}

// Clips just brought in with an arrow, which play ahead of their neighbours
const revealed = new Set();

function choose() {
  // Leaving the screen clears whatever was chosen by hand
  clips.forEach((clip) => { if (visibleShare(clip.video) === 0) clip.choice = null; });

  let current = clips.find((clip) => clip.choice === "play");
  if (!current && !calm.matches) {
    const middle = innerHeight / 2;
    const distance = ({ video }) => {
      const box = video.getBoundingClientRect();
      return Math.abs((box.top + box.bottom) / 2 - middle);
    };
    current = clips
      .filter((clip) => visibleShare(clip.video) >= 0.5)
      .sort((a, b) => distance(a) - distance(b) || revealed.has(b.video) - revealed.has(a.video))[0];
  }
  clips.forEach((clip) => {
    if (clip === current && clip.choice !== "pause") {
      if (clip.video.paused) start(clip.video);
    } else if (!clip.video.paused) {
      clip.video.pause();
    }
  });
}

let waiting = false;
function schedule() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => { waiting = false; choose(); });
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);

// Arrows on either side of each row of clips
document.querySelectorAll(".strip").forEach((strip) => {
  const slots = strip.querySelector(".slots");
  const [previous, next] = strip.querySelectorAll(":scope > button");
  const update = () => {
    const end = slots.scrollWidth - slots.clientWidth;
    previous.hidden = next.hidden = end < 2;
    previous.disabled = slots.scrollLeft < 2;
    next.disabled = slots.scrollLeft > end - 2;
  };
  // Remembers where the row is heading, so quick clicks each move one full clip
  let heading = null;
  const place = (slot) => slot.offsetLeft - slots.children[0].offsetLeft;
  const move = (event) => {
    const step = Number(event.currentTarget.dataset.step);
    const all = [...slots.children];
    const nearest = all.reduce((best, slot, i) =>
      Math.abs(place(slot) - slots.scrollLeft) < Math.abs(place(all[best]) - slots.scrollLeft) ? i : best, 0);
    const shown = Math.max(1, Math.round(slots.clientWidth / all[0].offsetWidth));
    heading = Math.min(all.length - shown, Math.max(0, (heading ?? nearest) + step));
    const reveal = all[step > 0 ? heading + shown - 1 : heading].querySelector("video");
    clips.forEach((clip) => {
      if (!slots.contains(clip.video)) return;
      revealed.delete(clip.video);
      if (clip.choice === "play") clip.choice = null;
    });
    if (reveal) revealed.add(reveal);
    slots.scrollTo({ left: place(all[heading]), behavior: calm.matches ? "auto" : "smooth" });
  };
  previous.addEventListener("click", move);
  next.addEventListener("click", move);
  // Scrolling by hand takes over from the arrows
  ["pointerdown", "wheel", "touchstart", "keydown"].forEach((type) =>
    slots.addEventListener(type, () => { heading = null; }, { passive: true }));
  slots.addEventListener("scroll", () => { update(); schedule(); }, { passive: true });
  addEventListener("resize", update);
  update();
});

// Underlines the section being read in the top menu
const menu = [...document.querySelectorAll('.top nav a[href^="#"]')];
function markSection() {
  const current = menu.filter((link) => document.querySelector(link.hash).getBoundingClientRect().top < innerHeight / 3).pop();
  menu.forEach((link) => {
    if (link === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}
addEventListener("scroll", markSection, { passive: true });

markSection();
choose();
