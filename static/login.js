const form = document.querySelector('#login-form');
const code = document.querySelector('#code');
const button = form.querySelector('button');
const message = document.querySelector('#login-status');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return;

  button.disabled = true;
  message.hidden = true;
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Photo-Steward': '1' },
      body: JSON.stringify({ code: code.value }),
    });
    if (response.ok) {
      code.value = '';
      window.location.replace('/');
      return;
    }
    const data = await response.json();
    message.textContent = data.error;
  } catch {
    message.textContent = '登录请求失败，请稍后重试。';
  }
  message.hidden = false;
  button.disabled = false;
  code.focus();
  code.select();
});
