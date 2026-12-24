const viewer = document.querySelector('dialog');
const enlarged = viewer.querySelector('img');
const caption = viewer.querySelector('strong');
viewer.querySelector('button').onclick = () => viewer.close();
viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
const stepButtons = [...viewer.querySelectorAll('.viewer-actions button')];
const run = document.getElementById('viewer-action');
viewer.onclose = () => {
  enlarged.removeAttribute('src');
  stepButtons.forEach(button => {button.onclick = null;});
};
viewer.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const button = stepButtons.find(b => b.getAttribute('aria-pressed') === 'false');
  button.click();
  if (stepButtons.includes(document.activeElement)) button.focus();
});
let touch;
enlarged.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
enlarged.addEventListener('touchend', event => {
  if (!touch || event.touches.length || (window.visualViewport?.scale || 1) > 1) return;
  const dx = event.changedTouches[0].clientX - touch.clientX;
  const dy = event.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > Math.max(40, 2*Math.abs(dy))) stepButtons[dx < 0 ? 1 : 0].click();
  touch = null;
}, {passive:true});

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
    const action = figure.closest('article').querySelector('.action a');
    run.href = action.href;
    run.textContent = action.textContent;
    function view(index) {
      const image = frames[index].querySelector('img');
      // Leave the original figure in place so closing restores focus to its trigger.
      enlarged.src = image.currentSrc || image.src;
      enlarged.alt = image.alt;
      caption.textContent = image.alt;
      stepButtons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
    }
    stepButtons.forEach((button,i) => {
      button.textContent = buttons[i].textContent;
      button.onclick = () => view(i);
    });
    view(frames[0].hidden ? 1 : 0);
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
