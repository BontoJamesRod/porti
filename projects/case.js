/* shared lightbox for the case-study pages: click or press Enter on a figure image to see it larger */
(() => {
  const lb = document.getElementById('lb');
  if (!lb) return;
  const img = document.getElementById('lbImg'), cap = document.getElementById('lbCap');
  document.querySelectorAll('figure img').forEach((el) => {
    el.tabIndex = 0; el.setAttribute('role', 'button');
    const open = () => {
      img.src = el.currentSrc || el.src; img.alt = el.alt;
      const fc = el.closest('figure').querySelector('figcaption');
      cap.textContent = fc ? fc.textContent : el.alt;
      lb.showModal();
    };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
  document.getElementById('lbClose').addEventListener('click', () => lb.close());
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
})();
