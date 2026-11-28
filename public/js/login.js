/* ---------------------------- admin login ---------------------------- */

if (localStorage.getItem('token')) {
  // Already signed in — verify and skip ahead.
  api('/auth/me')
    .then(() => (location.href = '/admin/index.html'))
    .catch(() => localStorage.removeItem('token'));
}

const form = document.getElementById('login-form');
const errorBox = document.getElementById('error');
const submit = document.getElementById('submit');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.style.display = 'none';
  submit.disabled = true;
  submit.textContent = 'Signing in…';

  try {
    const data = await api('/auth/login', {
      method: 'POST',
      json: {
        username: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value,
      },
    });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    location.href = '/admin/index.html';
  } catch (err) {
    showError(err.message);
    submit.disabled = false;
    submit.textContent = 'Sign in';
  }
});