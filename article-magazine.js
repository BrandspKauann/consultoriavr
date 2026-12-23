const bar = document.querySelector('.mag-progress');
function updateProgress() {
  const length = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = 'scaleX(' + (length > 0 ? Math.min(1, Math.max(0, scrollY / length)) : 0) + ')';
}
window.addEventListener('scroll', updateProgress, {passive: true});
window.addEventListener('resize', updateProgress);
updateProgress();

const status = document.querySelector('.mag-share [role="status"]');
for (const button of document.querySelectorAll('.mag [data-copy]')) {
  const original = button.textContent;
  const sample = button.dataset.copy === 'sample';
  button.addEventListener('click', async () => {
    const text = sample ? button.previousElementSibling.textContent.slice(1, -1) : document.querySelector('link[rel="canonical"]').href;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = sample ? 'Comunicado copiado' : 'Link copiado';
    } catch {
      button.textContent = sample ? 'Selecione e copie o texto acima' : 'Copie o endereço da página';
    }
    status.textContent = button.textContent;
    setTimeout(() => { button.textContent = original; status.textContent = ''; }, 3000);
  });
}
