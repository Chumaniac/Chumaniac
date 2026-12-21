// The public sample is fixed. The calendar never supplies birth data to the chart.
const modes = document.querySelectorAll('.switch button');
const pillars = document.getElementById('pillars');
const elements = document.getElementById('elements');
const sampleName = document.getElementById('sample-name');
const sampleNote = document.getElementById('sample-note');

function showPillar(button) {
  for (const item of pillars.children) item.setAttribute('aria-pressed', String(item === button));
  sampleName.textContent = button.firstChild.textContent + ' · ' +
    Array.from(button.querySelectorAll('b'), part => part.textContent).join('');
  sampleNote.textContent = button.dataset.note;
}

for (const pillar of pillars.children) pillar.addEventListener('click', () => showPillar(pillar));
for (const mode of modes) mode.addEventListener('click', () => {
  for (const item of modes) item.setAttribute('aria-pressed', String(item === mode));
  pillars.hidden = mode.getAttribute('aria-controls') !== 'pillars';
  elements.hidden = !pillars.hidden;
  if (pillars.hidden) {
    sampleName.textContent = '五行权重';
    sampleNote.textContent = '这张示例命盘中，火占 41.6%，金占 28.6%。数值取自正式站的八字示例。';
  } else {
    showPillar(pillars.querySelector('[aria-pressed="true"]'));
  }
});

// A single frame updates the active section, including the short section at the page end.
const links = Array.from(document.querySelectorAll('.rail a[href^="#"]:not(.brand)'));
const sections = links.map(link => document.querySelector(link.hash));
let queued = false;
function updateCurrent() {
  queued = false;
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  let index = 0;
  for (const [i, section] of sections.entries()) {
    if (section.getBoundingClientRect().top <= 112) index = i;
  }
  if (atEnd && window.scrollY > 0) index = links.length - 1;
  for (const [i, link] of links.entries()) {
    if (i === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function queueUpdate() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(updateCurrent);
}
window.addEventListener('scroll', queueUpdate, {passive: true});
window.addEventListener('resize', queueUpdate);
queueUpdate();
