const canvas = document.querySelector('canvas[data-experience]');
if (canvas) {
  const loaders = {
    garden: () => import('./garden.js'),
    sanctuary: () => import('./sanctuary.js'),
    pond: () => import('./pond.js'),
    bubbles: () => import('./bubbles.js?v=glasswing'),
    hummingbird: () => import('./hummingbird.js')
  };
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try {
      const module = await loaders[canvas.dataset.experience]();
      await module.mount(canvas);
      canvas.dataset.ready = 'true';
    } catch (error) {
      console.error(error);
      const notice = document.createElement('p');
      notice.className = 'art-error';
      notice.textContent = 'This experience couldn’t load. Reload to try again.';
      canvas.parentElement.append(notice);
    }
  }, { rootMargin: '100px' });
  observer.observe(canvas);
}
