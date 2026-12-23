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
// The five meters are the only source of weights for the ring and the selected share.
const ring = document.getElementById('weight-ring');
const weights = [...elements.children];
let consumed = 0;
for (const button of weights) {
  const meter = button.querySelector('meter');
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const length = meter.value - 0.5;
  for (const [name, value] of Object.entries({
    cx:56, cy:56, r:46, pathLength:100, fill:'none', transform:'rotate(-90 56 56)',
    stroke:getComputedStyle(button).getPropertyValue('--bar').trim(),
    'stroke-dasharray':length+' '+(100-length), 'stroke-dashoffset':-consumed,
  })) arc.setAttribute(name, String(value));
  // The labelled list buttons remain the keyboard equivalents of the painted arcs.
  const title = document.createElementNS('http://www.w3.org/2000/svg','title');
  title.textContent = meter.getAttribute('aria-label') + ' · ' + meter.value + '%';
  arc.append(title);
  arc.addEventListener('click', () => button.click());
  arc.addEventListener('pointerenter', () => button.classList.add('linked'));
  arc.addEventListener('pointerleave', () => button.classList.remove('linked'));
  button.addEventListener('pointerenter', () => arc.classList.add('linked'));
  button.addEventListener('pointerleave', () => arc.classList.remove('linked'));
  ring.append(arc);
  consumed += meter.value;
  button.addEventListener('click', () => {
    for (const row of weights) row.setAttribute('aria-pressed', String(row === button));
    for (const segment of ring.querySelectorAll('circle')) segment.classList.toggle('active', segment === arc);
    const label = meter.getAttribute('aria-label');
    const share = meter.value + '%';
    ring.firstElementChild.textContent = label;
    ring.querySelectorAll('text')[1].textContent = share;
    sampleName.textContent = label + ' · ' + share;
    sampleNote.textContent = '五行权重第 ' + (1 + weights.filter(row => row.querySelector('meter').value > meter.value).length) + ' 位';
  });
}
for (const group of [pillars, elements]) group.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const rows = [...group.children], index = rows.indexOf(event.target);
  const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
  if (index < 0 || (!forward && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp')) return;
  event.preventDefault();
  const target = rows[(index + (forward ? 1 : -1) + rows.length) % rows.length];
  target.focus();
  target.click();
});
for (const mode of modes) mode.addEventListener('click', () => {
  for (const item of modes) item.setAttribute('aria-pressed', String(item === mode));
  pillars.hidden = mode.getAttribute('aria-controls') !== 'pillars';
  elements.hidden = !pillars.hidden;
  ring.toggleAttribute('hidden', elements.hidden);
  if (pillars.hidden) {
    const chosen = elements.querySelector('[aria-pressed=true]');
    if (chosen) return chosen.click();
    ring.firstElementChild.textContent = '五行';
    ring.querySelectorAll('text')[1].textContent = '100%';
    sampleName.textContent = '五行权重';
    sampleNote.textContent = '这张示例命盘中，火占 41.6%，金占 28.6%。数值取自正式站的八字示例。';
  } else {
    showPillar(pillars.querySelector('[aria-pressed="true"]'));
  }
});

if ('__NATIVE_WORKSPACE__' in window) {
  document.getElementById('edition-label').textContent = '离线日历';
  document.title = 'Ordarc · 示例命盘与离线日历';
}
// Switch workspaces without remounting the calendar, chart, or checklist.
const links = Array.from(document.querySelectorAll('.rail a[href^="#"]:not(.brand)'));
const workspaces = new Map(links.map(link => [
  link.hash, link.hash === '#workbench' ? document.querySelector('.intro') : document.querySelector(link.hash)
]));
function showWorkspace(moveFocus) {
  const target = document.getElementById(location.hash.slice(1));
  const key = [...workspaces].find(([, node]) => node.contains(target))?.[0] ??
    (target?.closest('.notes') ? '#transfer' : '#workbench');
  for (const [hash, node] of workspaces) node.hidden = hash !== key;
  document.querySelector('.notes').hidden = key !== '#transfer';
  for (const link of links) {
    if (link.hash === key) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  document.title = 'Ordarc · ' + workspaces.get(key).querySelector('h1,h2').textContent;
  if (!moveFocus) return;
  if (target === document.getElementById('civil')) {
    target.focus();
    target.scrollIntoView({block:'center'});
    return;
  }
  const heading = workspaces.get(key).querySelector('h1,h2');
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', () => showWorkspace(true));
showWorkspace(false);
