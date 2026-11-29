const canvas = document.querySelector('canvas[data-experience]');
if (canvas) {
  const loaders = {
    garden: () => import('./garden.js?v=growth'),
    sanctuary: () => import('./sanctuary.js?v=audit'),
    pond: () => import('./pond.js?v=macro'),
    bubbles: () => import('./bubbles.js?v=living'),
    hummingbird: () => import('./hummingbird.js?v=audit')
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
