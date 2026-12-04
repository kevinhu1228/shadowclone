import { liveFrame, stillFrame } from "./frame";

function webglAvailable(): boolean {
  const probe = document.createElement("canvas");
  return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
}

async function fontsReady(): Promise<void> {
  await Promise.all([document.fonts.load("400 16px Anton"), document.fonts.load("600 12px 'IBM Plex Mono'")]).catch(() => []);
}

export async function mountHero(): Promise<void> {
  const stage = document.querySelector<HTMLElement>("[data-hero-stage]");
  const canvas = stage?.querySelector("canvas");
  const layer = stage?.querySelector<HTMLElement>("[data-hero-labels]");
  if (!stage || !layer || !(canvas instanceof HTMLCanvasElement) || !webglAvailable()) return;
  await fontsReady();
  const [{ createHeroScene }, { mountLabels }] = await Promise.all([import("./scene"), import("./labels")]);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const narrow = window.innerWidth < 700;
  const scene = createHeroScene({ canvas, pixelRatio: Math.min(window.devicePixelRatio, narrow ? 1.5 : 2) });
  const labels = mountLabels({ layer, caption: stage.querySelector<HTMLElement>("[data-hero-caption]") });
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let visible = true;
  let frame = 0;
  let last = performance.now();
  let clock = 0;
  const drawStill = () => {
    const still = stillFrame();
    labels.update({ frame: still, points: scene.render({ frame: still, pointerX: 0, pointerY: 0 }) });
  };
  const size = () => scene.resize({ width: stage.clientWidth, height: stage.clientHeight });
  size();
  stage.dataset.ready = "true";
  if (reduced) {
    drawStill();
    new ResizeObserver(() => {
      size();
      drawStill();
    }).observe(stage);
    return;
  }
  new ResizeObserver(size).observe(stage);
  if (fine)
    window.addEventListener("pointermove", (event) => {
      pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = (event.clientY / window.innerHeight) * 2 - 1;
    });
  const tick = (now: number) => {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock += seconds;
    const ease = 1 - Math.exp(-5 * seconds);
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;
    const current = liveFrame(clock);
    labels.update({ frame: current, points: scene.render({ frame: current, pointerX: pointer.x, pointerY: pointer.y }) });
    frame = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
  };
  const resume = () => {
    if (frame || !visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    resume();
  }).observe(stage);
  document.addEventListener("visibilitychange", resume);
  resume();
}
