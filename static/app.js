const fileInput = document.querySelector('#file');
const dropzone = document.querySelector('#dropzone');
const dropHint = document.querySelector('#drop-hint');
const preview = document.querySelector('#preview');
const fileName = document.querySelector('#file-name');
const analyze = document.querySelector('#analyze');
const status = document.querySelector('#status');
const result = document.querySelector('#result');
const suggestion = document.querySelector('#suggestion');
const copyStatus = document.querySelector('#copy-status');
const supported = new Set(['image/jpeg', 'image/png', 'image/webp']);
let selection;
let previewUrl;
let activeRequest;

function goToLogin() {
  activeRequest?.abort();
  activeRequest = undefined;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `photo_steward_session=; Path=/; Max-Age=0; SameSite=Strict${secure}`;
  window.location.replace('/login');
}

document.querySelector('#logout').addEventListener('click', goToLogin);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});

function showStatus(message, kind = '') {
  result.hidden = true;
  status.hidden = false;
  status.dataset.kind = kind;
  status.textContent = message;
}

function selectFile(file) {
  activeRequest?.abort();
  activeRequest = undefined;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  preview.removeAttribute('src');
  preview.hidden = true;
  dropHint.hidden = false;
  fileName.hidden = true;
  analyze.disabled = true;
  analyze.textContent = '开始分析';
  selection = undefined;

  if (!supported.has(file.type) || file.size === 0) {
    showStatus('请选择有效的 JPEG、PNG 或 WebP 图片。', 'error');
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showStatus('图片超过 8 MB，请缩小后重试。', 'error');
    return;
  }
  selection = file;
  previewUrl = URL.createObjectURL(file);
  preview.src = previewUrl;
  preview.hidden = false;
  dropHint.hidden = true;
  fileName.textContent = file.name;
  fileName.hidden = false;
  analyze.disabled = false;
  showStatus('图片已就绪。点击「开始分析」查看结果。');
}

function showResult(data) {
  document.querySelector('#category').textContent = data.category;
  document.querySelector('#summary').textContent = data.summary;
  document.querySelector('#tags').replaceChildren(...data.tags.map(({ group, value }) => {
    const item = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = group;
    item.append(label, value);
    return item;
  }));
  suggestion.textContent = data.filename;
  copyStatus.textContent = '';
  status.hidden = true;
  result.hidden = false;
}

dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  if (fileInput.files.length) selectFile(fileInput.files[0]);
  fileInput.value = '';
});
dropzone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropzone.classList.add('dragging');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  if (event.dataTransfer.files.length) selectFile(event.dataTransfer.files[0]);
});

analyze.addEventListener('click', async () => {
  if (!selection || activeRequest) return;
  const controller = new AbortController();
  activeRequest = controller;
  analyze.disabled = true;
  analyze.textContent = '分析中…';
  showStatus('正在分析图片，请稍候。');
  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': selection.type, 'X-Photo-Steward': '1' },
      body: selection,
      signal: controller.signal,
    });
    if (activeRequest !== controller) return;
    if (response.status === 401) {
      goToLogin();
      return;
    }
    const data = await response.json();
    if (activeRequest !== controller) return;
    if (response.ok) showResult(data);
    else showStatus(data.error, 'error');
  } catch {
    if (activeRequest === controller) showStatus('分析失败，请确认本地服务正在运行后重试。', 'error');
  } finally {
    if (activeRequest === controller) {
      activeRequest = undefined;
      analyze.disabled = false;
      analyze.textContent = '开始分析';
    }
  }
});

document.querySelector('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(suggestion.textContent);
    copyStatus.textContent = '文件名已复制。';
  } catch {
    copyStatus.textContent = '复制失败，可以选中文件名手动复制。';
  }
});
