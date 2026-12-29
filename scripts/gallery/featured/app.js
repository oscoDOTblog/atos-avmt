import { loadObject, unloadObject } from './viewer.js';
import { icon } from './icons.js';
const $ = id => document.getElementById(id);
const { catalog, covers } = JSON.parse($('data').textContent);
$('data').remove();
$('opening').remove();
if (location.protocol === 'file:')
  $('back').hidden = true;
document.querySelectorAll('[data-i]').forEach(e => e.outerHTML = icon(e.dataset.i));
const groups = { all: 'All collections', market: 'Mandarin Market', phrases: 'First phrases', people: 'People & gestures', nature: 'Nature & tools' };
const features = Object.keys(groups).slice(1), captions = ['A fruit stall and its vendor on a grassy hillside', 'A teacher asks a student a question, and the student answers', 'Three figures on a path among green trees', 'A short-tailed bird beside a lidded bowl and a gold ingot'];
const colors = ['#e4f2ff', '#fff0d4', '#e2f4e6', '#f8e5ee', '#eee9ff', '#fff1dc', '#fbe4db', '#dff3f7', '#e2effe', '#fff0d8', '#f4ecff', '#e2f3e9', '#fce8d9', '#def1fd', '#ffecee'];
catalog.forEach((d, i) => d.bg = colors[i % colors.length]);
let saved = new Set();
try {
  saved = new Set(JSON.parse(localStorage.getItem('avmt-bookmarks-v1') || '[]').filter(id => catalog.some(x => x.id === id)));
}
catch { /* Storage may be unavailable when viewing a saved file. */ }
let slide = 0, group = 'all', kind = 0, savedOnly = false, shown = [], current;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scrollToEl = el => el.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });

function feature(n) {
  slide = (n + features.length) % features.length;
  const key = features[slide], a = catalog.filter(d => d.group === key), m = a.filter(d => d.motion).length;
  $('scene').src = covers[key];
  $('scene').alt = captions[slide];
  $('title').textContent = groups[key];
  $('summary').innerHTML = (a.length - m) + ' models' + (m ? ' <span>·</span> ' + m + (m === 1 ? ' animation' : ' animations') : '');
  Array.from($('dots').children).forEach((d, i) => d.setAttribute('aria-pressed', i === slide));
}
$('dots').innerHTML = features.map(k => '<button aria-label="Feature ' + groups[k] + '"></button>').join('');
Array.from($('dots').children).forEach((b, i) => b.onclick = () => feature(i));
$('prev').onclick = () => feature(slide - 1);
$('next').onclick = () => feature(slide + 1);
feature(0);

function resetAll() {
  group = 'all';
  kind = 0;
  $('query').value = '';
  savedOnly = false;
  render();
}
$('home').onclick = () => {
  resetAll();
  feature(0);
  scrollToEl(document.body);
};
$('explore').onclick = () => {
  resetAll();
  group = features[slide];
  render();
  scrollToEl($('library'));
};
$('top').onclick = () => scrollToEl(document.body);
$('reset').onclick = $('viewall').onclick = resetAll;
$('query').oninput = render;
$('saved').onclick = () => {
  const mode = !savedOnly;
  resetAll();
  savedOnly = mode;
  render();
};
const strip = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]/g, '');

function save(d) {
  if (saved.has(d.id))
    saved.delete(d.id);
  else
    saved.add(d.id);
  try {
    localStorage.setItem('avmt-bookmarks-v1', JSON.stringify([...saved]));
  }
  catch { /* Storage may be unavailable when viewing a saved file. */ }
  if ($('viewer').open) {
    mark();
    $('total').textContent = saved.size;
    return;
  }
  const b = document.getElementById('mark-' + d.id), unfocus = savedOnly && b === document.activeElement;
  if (savedOnly) {
    render();
    if (unfocus)
      ($('cards').querySelector('.save') || $('viewall')).focus({ preventScroll: true });
  }
  else {
    sync(b, d);
    $('total').textContent = saved.size;
  }
}

function sync(el, d) {
  el.setAttribute('aria-pressed', saved.has(d.id));
  el.title = (saved.has(d.id) ? 'Unsave ' : 'Save ') + d.en;
  el.setAttribute('aria-label', el.title);
  el.innerHTML = icon('bookmark');
}
const mark = () => sync($('keep'), current);
$('keep').onclick = () => save(current);

function changeType(i) {
  kind = i;
  render();
  $('tabs').children[i].focus({ preventScroll: true });
}

function changeGroup(k) {
  group = k;
  $('options').hidden = true;
  $('group').setAttribute('aria-expanded', false);
  render();
  $('group').focus({ preventScroll: true });
}
$('group').onclick = () => {
  $('options').hidden = !$('options').hidden;
  $('group').setAttribute('aria-expanded', !$('options').hidden);
};
document.addEventListener('click', e => {
  if (!e.target.closest('.filter')) {
    $('options').hidden = true;
    $('group').setAttribute('aria-expanded', false);
  }
});
for (const id of ['grid', 'list'])
  $(id).onclick = () => {
    $('cards').classList.toggle('rows', id === 'list');
    ['grid', 'list'].forEach(k => $(k).setAttribute('aria-pressed', k === id));
  };

function render() {
  const query = strip($('query').value);
  const results = catalog.filter(d => (group === 'all' || group === d.group) && (!savedOnly || saved.has(d.id)) && [d.han, d.py, d.en, d.id].some(x => strip(x).includes(query)));
  const sets = [results, results.filter(d => !d.motion), results.filter(d => d.motion)];
  shown = sets[kind];
  $('total').textContent = saved.size;
  $('saved').setAttribute('aria-pressed', savedOnly);
  $('hero').hidden = savedOnly || !!query;
  $('library').style.paddingTop = $('hero').hidden ? '30px' : '';
  $('collection').textContent = groups[group];
  $('options').innerHTML = Object.entries(groups).map(([k, v]) => '<button aria-pressed="' + (k === group) + '">' + v + (k === group ? icon('check') : '') + '</button>').join('');
  Array.from($('options').children).forEach((b, i) => b.onclick = () => changeGroup(Object.keys(groups)[i]));
  $('tabs').innerHTML = ['All assets', 'Models', 'Animations'].map((v, i) => '<button class="tab" aria-pressed="' + (kind === i) + '">' + (i ? icon(i === 1 ? 'cube' : 'animate') : '') + v + '<b>' + sets[i].length + '</b></button>').join('');
  Array.from($('tabs').children).forEach((b, i) => b.onclick = () => changeType(i));
  $('status').hidden = !savedOnly && !query && group === 'all';
  $('result').textContent = (savedOnly ? 'Saved · ' : '') + shown.length + (shown.length === 1 ? ' asset' : ' assets') + (query ? ' matching “' + $('query').value.trim() + '”' : '');
  $('empty').hidden = !!shown.length;
  $('message').textContent = savedOnly && !saved.size ? 'Select the bookmark on a model or animation to save it here.' : 'Try another word or clear your filters.';
  $('cards').innerHTML = shown.map(d => `
<article style="--bg:${d.bg}">
<button class="card" aria-label="Open ${d.en} ${d.motion ? 'animation' : 'model'}">
 <span class="preview">
 <img draggable="false" alt="" src="${d.card}">
 ${d.motion ? '<span class="length">' + icon('play') + '0:02</span>' : ''}
 </span>
 <span class="caption">
 <strong lang="zh">${d.han}</strong>
 <span class="py">${d.py}</span>
 <span class="name">${d.en}</span>
 <span class="category">${groups[d.group]}</span>
 </span>
</button>
<button id="mark-${d.id}" class="save"></button>
</article>`).join('');
  Array.from($('cards').children).forEach((el, i) => {
    const d = shown[i], b = el.lastElementChild;
    sync(b, d);
    b.onclick = () => save(d);
    el.firstElementChild.onclick = () => openAsset(d);
  });
}
const dlg = $('viewer');

function openAsset(d) {
  current = d;
  $('stage').style.setProperty('--bg', d.bg);
  $('heading').innerHTML = '<strong lang="zh">' + d.han + '</strong>' + d.en + '<small>' + d.py + '</small>';
  $('info').textContent = (d.motion ? 'Animation · 2s' : '3D model') + ' · ' + d.tris.toLocaleString('en-US') + ' triangles · ' + Math.round(d.bytes / 1024) + ' KB';
  $('download').href = d.glb;
  $('download').download = d.id + '.glb';
  $('prevItem').hidden = $('nextItem').hidden = shown.length <= 1;
  mark();
  $('poster').src = d.card;
  $('poster').hidden = false;
  $('loading').hidden = false;
  $('playback').hidden = $('hint').hidden = true;
  if (!dlg.open)
    dlg.showModal();
  loadObject(d, d.glb);
}

function step(n) {
  openAsset(shown[(shown.indexOf(current) + n + shown.length) % shown.length]);
}
$('prevItem').onclick = () => step(-1);
$('nextItem').onclick = () => step(1);
$('close').onclick = () => dlg.close();
dlg.onclick = e => {
  if (e.target === dlg)
    dlg.close();
};
dlg.onclose = () => {
  unloadObject();
  dlg.classList.remove('big');
  if (savedOnly)
    render();
  else
    document.querySelectorAll('article .save').forEach((b, i) => sync(b, shown[i]));
};
$('full').onclick = () => dlg.classList.toggle('big');
document.addEventListener('keydown', e => {
  if (dlg.open) {
    if (e.target === $('scrub'))
      return;
    if (e.key === 'ArrowLeft')
      step(-1);
    if (e.key === 'ArrowRight')
      step(1);
    return;
  }
  if (e.key === 'Escape' && !$('options').hidden) {
    $('options').hidden = true;
    $('group').setAttribute('aria-expanded', false);
    $('group').focus();
  }
  if (e.key === '/' && e.target !== $('query') && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    $('query').focus();
  }
});
render();
