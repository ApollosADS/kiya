(() => {
  const story = document.getElementById('scrollytelling-parcours');
  const stage = story.querySelector('[data-story-stage]');
  const viewport = stage.querySelector('[data-story-viewport]');
  const mount = viewport.querySelector('[data-scene-mount]');
  const pickup = viewport.querySelector('[data-scene-pickup]');
  const destination = viewport.querySelector('[data-scene-destination]');
  const qr = viewport.querySelector('[data-scene-qr]');
  const qrLabel = qr.querySelector('[data-scene-qr-label]');
  const chapters = [...story.querySelectorAll('[data-story-step]')];
  const links = [...stage.querySelectorAll('[data-story-jump]')];
  const stateLabel = stage.querySelector('[data-story-state]');
  const captionTitle = stage.querySelector('[data-story-caption-title]');
  const captionCopy = stage.querySelector('[data-story-caption-copy]');
  const captions = chapters.map((chapter) => ({
    title: chapter.querySelector('h3').textContent,
    copy: chapter.querySelector('p').textContent
  }));
  const header = document.querySelector('.site-header');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // The parcel reaches the recipient at .94. The remaining scene is the rider's exit.
  const sceneCues = [0, .72, .85, .94];
  const departureDuration = 1900;

  let activeStep = -1;
  let departureStarted = null;
  let departure = 0;
  let frame = 0;
  let scene = null;
  let sceneAttempted = false;
  let sceneNearby = !('IntersectionObserver' in window);
  let previousProgress = -1;
  let previousWidth = 0;
  let previousHeight = 0;

  stage.hidden = false;
  story.querySelector('.story-narrative').setAttribute('aria-hidden', 'true');
  story.classList.add('has-story');

  function readingLine() {
    return header.offsetHeight + 1;
  }

  function showFallback() {
    viewport.removeAttribute('data-webgl');
    pickup.hidden = destination.hidden = qr.hidden = true;
    if (scene) scene.dispose();
    scene = null;
    mount.replaceChildren();
  }

  function ensureScene() {
    if (sceneAttempted) return;
    sceneAttempted = true;
    scene = window.KiyaScene?.create(mount) ?? null;
    if (!scene) {
      showFallback();
      return;
    }
    scene.canvas.addEventListener('webglcontextlost', showFallback, { once: true });
  }

  function placeMarker(marker, point, width, height, visible = true) {
    const fits = visible && point.vis && point.x > 66 && point.x < width - 66 && point.y > 28 && point.y < height - 12;
    marker.hidden = !fits;
    if (fits) marker.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -100%)`;
  }

  function drawScene(progress, time) {
    const width = mount.clientWidth;
    const height = mount.clientHeight;
    if (!sceneNearby || !width || !height) return;

    try {
      ensureScene();
      if (!scene) return;
      const resized = width !== previousWidth || height !== previousHeight;
      if (resized) scene.resize();
      if (!resized && progress === previousProgress) return;

      const points = scene.render(progress, time / 1000, reducedMotion.matches);
      placeMarker(pickup, points.pickup, width, height, progress < .78);
      placeMarker(destination, points.dest, width, height);
      qr.hidden = progress < .60 || progress >= .80;
      if (!qr.hidden) {
        const scanned = progress >= .70;
        qr.toggleAttribute('data-scanned', scanned);
        qrLabel.textContent = scanned ? 'Retrait confirmé' : 'Scan du QR…';
      }

      viewport.setAttribute('data-webgl', '');
      previousProgress = progress;
      previousWidth = width;
      previousHeight = height;
    } catch {
      showFallback();
    }
  }

  function statusAt(progress, chapter) {
    if (progress >= 1) return 'Course terminée';
    if (progress >= .95) return 'Le livreur repart';
    if (progress >= .94) return chapters[3].dataset.status;
    if (progress >= .905) return 'Remise en cours';
    if (progress >= .76) return chapters[2].dataset.status;
    if (progress >= .70) return chapters[1].dataset.status;
    if (progress >= .52) return 'Collecte en cours';
    if (progress >= .22) return 'Livreur en approche';
    return chapters[chapter].dataset.status;
  }

  function finalProgress(time, pixelsPastRemise) {
    if (reducedMotion.matches) return 1;
    departureStarted ??= time;
    const timed = (time - departureStarted) / departureDuration;
    const scrolled = pixelsPastRemise / Math.max(1, stage.offsetHeight * .42);
    departure = Math.min(1, Math.max(departure, timed, scrolled));
    if (departure < 1 && sceneNearby) schedule();
    return departure;
  }

  function render(time) {
    frame = 0;
    const line = readingLine();
    const positions = chapters.map((chapter) => chapter.getBoundingClientRect().top);
    let next = 0;
    for (let index = 1; index < positions.length; index += 1) {
      if (positions[index] <= line) next = index;
    }
    const end = chapters.length - 1;
    const following = Math.min(next + 1, end);
    const distance = positions[following] - positions[next];
    // Allow for the two-pixel offset used when a timeline link is selected.
    const stepPixels = Math.max(0, line - positions[next] - 3);
    const mix = distance > 3 && !reducedMotion.matches ? Math.min(1, stepPixels / (distance - 3)) : 0;
    let progress = sceneCues[next] + (sceneCues[following] - sceneCues[next]) * mix;
    if (next === end) {
      departure = finalProgress(time, stepPixels);
      progress = departure >= 1 ? 1 : sceneCues[end] + departure * (1 - sceneCues[end]);
    } else {
      departureStarted = null;
      departure = 0;
    }
    viewport.style.setProperty('--departure', departure.toFixed(3));
    stage.style.setProperty('--progress', ((next + mix) / end).toFixed(3));
    const state = statusAt(progress, next);
    if (stateLabel.textContent !== state) stateLabel.textContent = state;

    if (next !== activeStep) {
      activeStep = next;
      captionTitle.textContent = captions[next].title;
      captionCopy.textContent = captions[next].copy;
      links.forEach((link, index) => {
        link.toggleAttribute('data-complete', index < next);
        if (index === next) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
      });
    }
    drawScene(progress, time);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  for (const [index, link] of links.entries()) {
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = chapters[index].getBoundingClientRect();
      event.preventDefault();
      window.scrollBy({ top: target.top - readingLine() + 2, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      sceneNearby = entry.isIntersecting;
      if (sceneNearby) schedule();
    }, { rootMargin: '120px 0px' }).observe(viewport);
  }
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(story);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  reducedMotion.addEventListener('change', schedule);
  schedule();
})();
