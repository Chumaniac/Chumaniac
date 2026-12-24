const gallery = document.querySelector('dialog');
const frames = [...document.querySelectorAll('.frame')];
const byId = id => document.getElementById(id);
let current = 0;

function show(index) {
  current = (index + frames.length) % frames.length;
  const frame = frames[current];
  const image = byId('picture');
  image.alt = frame.querySelector('img').alt;
  image.src = frame.href;
  byId('original').href = byId('full').href = frame.href;
  byId('count').textContent = 'GenkoyAI　' + (current + 1) + ' / ' + frames.length;
  byId('name').textContent = frame.querySelector('strong').textContent;
  byId('tip').textContent = frame.querySelector('span').textContent;
}
frames.forEach((frame, index) => {
  frame.addEventListener('click', event => {
    if (!gallery.showModal || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    show(index);
    gallery.showModal();
  });
});
byId('close').onclick = () => gallery.close();
byId('prev').onclick = () => show(current - 1);
byId('next').onclick = () => show(current + 1);
gallery.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
});
gallery.addEventListener('click', event => {
  if (event.target === gallery) gallery.close();
});
