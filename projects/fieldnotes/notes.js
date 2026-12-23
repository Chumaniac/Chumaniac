const viewer = document.querySelector('dialog');
const enlarged = viewer.querySelector('img');
const caption = viewer.querySelector('strong');
viewer.querySelector('button').onclick = () => viewer.close();
viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
viewer.onclose = () => enlarged.removeAttribute('src');

for (const figure of document.querySelectorAll('figure')) {
  const controls = figure.querySelector('.switch');
  const buttons = controls.querySelectorAll('[aria-pressed]');
  const frames = figure.querySelectorAll('.frame');
  function show(index) {
    frames.forEach((frame, i) => {
      frame.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
  }
  function zoom() {
    const image = figure.querySelector('.frame:not([hidden]) img');
    enlarged.src = image.currentSrc || image.src;
    caption.textContent = image.alt;
    viewer.showModal();
  }
  buttons.forEach((button, i) => button.onclick = () => show(i));
  frames.forEach(frame => frame.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    zoom();
  });
  controls.querySelector('.expand').onclick = zoom;
  show(0);
  controls.hidden = false;
}

const contents = document.querySelector('nav');
const links = Array.from(contents.querySelectorAll('a:not(.index)'));
const chapters = links.map(link => document.getElementById(link.hash.slice(1)));
let current = -1;
function syncIndex() {
  const boundary = Math.max(110, innerHeight * .28);
  let index = 0;
  for (const [i, chapter] of chapters.entries()) {
    if (chapter.getBoundingClientRect().top > boundary) break;
    index = i;
  }
  if (current === index) return;
  links[current]?.removeAttribute('aria-current');
  current = index;
  const active = links[index];
  active.setAttribute('aria-current', 'location');
  // Only scroll the index itself. Never shift the document while following an anchor.
  if (contents.scrollWidth > contents.clientWidth)
    contents.scrollLeft = active.offsetLeft - (contents.clientWidth - active.offsetWidth) / 2;
  if (contents.scrollHeight > contents.clientHeight)
    contents.scrollTop = active.offsetTop - (contents.clientHeight - active.offsetHeight) / 2;
}
let scheduled = false;
function requestSync() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {scheduled = false; syncIndex();});
}
addEventListener('scroll', requestSync, {passive:true});
addEventListener('resize', requestSync);
addEventListener('pageshow', requestSync);
syncIndex();
