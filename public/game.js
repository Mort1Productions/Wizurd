(() => {
  "use strict";

  const canvas = document.querySelector("#world");
  const ctx = canvas.getContext("2d");
  const scene = document.querySelector("#scene");
  const target = document.querySelector("#wizard");
  const restart = document.querySelector("#restart");
  const status = document.querySelector("#status");
  const message = document.querySelector("#message");
  const hint = document.querySelector("#hint");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const images = {};
  const chickenPixels = [
    ".........rr.....",
    "........rrrr....",
    "........wwww....",
    "..w....wwwkwy...",
    "..ww..wwwwwwyy..",
    "...wwwwwwwwwr...",
    "...wwwwwgwww....",
    "..wwwwwggwww....",
    "..wwwwgggwww....",
    "...wwwwwwww.....",
    "....wwwwww......",
    ".....y..y.......",
    "....yy..yy......"
  ];
  const chickenColors = { w: "#f5eed5", g: "#c5c7ac", y: "#efb44d", r: "#c6604d", k: "#263530" };
  let width = 320;
  const height = 220;
  const groundY = 153;
  let dead = false;
  let deathTime = 0;
  let startTime = performance.now();
  let hover = false;
  let ready = false;
  let raf = null;

  const hitSound = new Audio("./assets/hit.wav");
  hitSound.volume = .22;

  function resize() {
    const available = Math.floor(document.querySelector(".scene-frame").clientWidth - 14);
    const scale = Math.max(1, Math.floor(available / 320));
    width = Math.min(320, available);
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * scale}px`;
    canvas.style.height = `${height * scale}px`;
    scene.style.width = `${width * scale}px`;
    scene.style.height = `${height * scale}px`;
    target.style.left = `${Math.floor(width / 2 - 42) * scale}px`;
    target.style.top = `${(groundY - 78) * scale}px`;
    target.style.width = `${84 * scale}px`;
    target.style.height = `${88 * scale}px`;
    ctx.imageSmoothingEnabled = false;
    if (ready) draw(performance.now());
  }

  function pixelRing(cx, cy, radiusX, radiusY, color, step = 8) {
    ctx.fillStyle = color;
    for (let degree = 0; degree < 360; degree += step) {
      const angle = degree * Math.PI / 180;
      ctx.fillRect(Math.round(cx + Math.cos(angle) * radiusX), Math.round(cy + Math.sin(angle) * radiusY), 2, 2);
    }
  }

  function drawChicken(cx) {
    const x = cx - 80;
    const y = groundY - 21;
    ctx.fillStyle = "#08181180";
    ctx.fillRect(x + 4, y + 24, 22, 5);
    chickenPixels.forEach((row, py) => {
      for (let px = 0; px < row.length; px++) {
        const color = chickenColors[row[px]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x + px * 2, y + py * 2, 2, 2);
      }
    });
  }

  function draw(now) {
    if (!ready) return;
    const elapsed = now - startTime;
    const cx = Math.floor(width / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(images.forest, Math.floor((640 - width) / 2), 0, width, height, 0, 0, width, height);
    ctx.fillStyle = "rgba(8, 26, 30, .48)";
    ctx.fillRect(0, 0, width, height);

    // The original artwork is drawn at whole-pixel sizes with integer scaling.
    ctx.fillStyle = "rgba(7, 20, 19, .30)";
    ctx.fillRect(0, 0, width, 20);
    ctx.fillRect(0, height - 30, width, 30);
    pixelRing(cx, groundY + 1, 38, 12, dead ? "#596249" : "#a7bb7470");
    pixelRing(cx, groundY + 1, 44, 15, dead ? "#59624950" : "#a7bb7440", 16);
    ctx.fillStyle = "#08181180";
    ctx.fillRect(cx - 17, groundY - 2, 34, 6);
    drawChicken(cx);

    const age = dead ? now - deathTime : 0;
    const fall = dead ? (reducedMotion ? 1 : Math.min(1, age / 330)) : 0;
    const frame = dead ? 0 : (reducedMotion ? 0 : Math.floor(elapsed / 190) % 5);
    const bob = dead || reducedMotion ? 0 : (Math.floor(elapsed / 380) % 2);
    ctx.save();
    ctx.translate(cx, groundY - 3 + fall * 2);
    ctx.rotate(fall * Math.PI / 2);
    if (dead) {
      ctx.globalAlpha = 1 - fall * .3;
      ctx.filter = fall >= 1 ? "grayscale(.85) brightness(.70)" : "none";
    } else if (hover) {
      ctx.filter = "brightness(1.16)";
    }
    ctx.drawImage(images.wizard, frame * 32, 0, 32, 32, -32, -61 - bob, 64, 64);
    if (dead && age < 90 && !reducedMotion) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(248, 241, 200, .45)";
      ctx.fillRect(-28, -60, 56, 64);
    }
    ctx.restore();

    if (!dead && !reducedMotion) {
      for (let i = 0; i < 6; i++) {
        const period = (elapsed / 2300 + i / 6) % 1;
        const x = cx + Math.round(Math.sin(i * 3.1 + elapsed / 2100) * (27 + i * 4));
        const y = groundY + 13 - Math.round(period * 76);
        ctx.fillStyle = `rgba(206, 223, 135, ${Math.sin(period * Math.PI) * .6})`;
        ctx.fillRect(x, y, 1, 2);
      }
    }

    if (dead && age < 850 && !reducedMotion) {
      const progress = age / 850;
      for (let i = 0; i < 20; i++) {
        const angle = i * Math.PI * 2 / 20;
        const x = cx + Math.cos(angle) * progress * (30 + i % 5 * 5);
        const y = groundY - 31 + Math.sin(angle) * progress * 35 - progress * 25;
        ctx.fillStyle = i % 3 ? `rgba(190, 149, 239, ${1 - progress})` : `rgba(255, 228, 155, ${1 - progress})`;
        ctx.fillRect(Math.round(x), Math.round(y), i % 2 + 2, i % 2 + 2);
      }
    }
  }

  function animate(now) {
    draw(now);
    if (!dead || (!reducedMotion && now - deathTime < 1000)) {
      raf = requestAnimationFrame(animate);
    } else {
      raf = null;
    }
  }

  function startAnimation() {
    if (raf === null) raf = requestAnimationFrame(animate);
  }

  function defeat(event) {
    if (!ready || dead) return;
    dead = true;
    deathTime = performance.now();
    target.disabled = true;
    restart.disabled = false;
    document.querySelector("#health-value").textContent = "0 / 1 HP";
    document.querySelector("#health-fill").style.width = "0%";
    document.querySelector("#status-label").textContent = "DEAD";
    document.querySelector("#scene-caption").textContent = "A TRULY SHORT ADVENTURE";
    status.classList.add("is-dead");
    scene.classList.add("is-dead");
    canvas.setAttribute("aria-label", "The defeated wizard lies in the forest clearing, with a small chicken beside him");
    message.textContent = "The wizard is dead.";
    hint.textContent = "Well. That was quick.";
    hitSound.currentTime = 0;
    hitSound.play().catch(() => {});
    if (event.detail === 0) restart.focus({ preventScroll: true });
    draw(performance.now());
    startAnimation();
  }

  function resurrect() {
    if (!ready || !dead) return;
    dead = false;
    deathTime = 0;
    startTime = performance.now();
    restart.disabled = true;
    target.disabled = false;
    document.querySelector("#health-value").textContent = "1 / 1 HP";
    document.querySelector("#health-fill").style.width = "100%";
    document.querySelector("#status-label").textContent = "ALIVE";
    document.querySelector("#scene-caption").textContent = "THE LAST SPELL";
    status.classList.remove("is-dead");
    scene.classList.remove("is-dead");
    canvas.setAttribute("aria-label", "A pixel-art wizard and a small chicken standing in a moonlit forest clearing");
    message.textContent = "Click the wizard.";
    hint.textContent = "One click. One very unfortunate wizard.";
    target.focus({ preventScroll: true });
    draw(performance.now());
    startAnimation();
  }

  function loadImage(name, source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { images[name] = image; resolve(); };
      image.onerror = () => reject(new Error(`Unable to load ${name}`));
      image.src = source;
    });
  }

  target.addEventListener("click", defeat);
  target.addEventListener("pointerenter", () => { hover = true; });
  target.addEventListener("pointerleave", () => { hover = false; });
  restart.addEventListener("click", resurrect);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && raf !== null) { cancelAnimationFrame(raf); raf = null; }
    else if (!document.hidden && ready) startAnimation();
  });

  resize();
  Promise.all([
    loadImage("wizard", "./assets/wizard.png"),
    loadImage("forest", "./assets/forest.png")
  ]).then(() => {
    ready = true;
    target.disabled = false;
    resize();
    startAnimation();
  }).catch(() => {
    message.textContent = "The wizard got lost.";
    hint.textContent = "Please reload to try loading the artwork again.";
    document.querySelector("#status-label").textContent = "OFFLINE";
  });
})();
