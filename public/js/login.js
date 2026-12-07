(function () {
  var cfg = document.getElementById('login-config');
  if (!cfg) return;
  var errorBox = document.getElementById('login-error');

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function onCredential(response) {
    errorBox.hidden = true;
    fetch(cfg.dataset.loginUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ credential: response.credential })
    })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (result) {
        if (!result.ok) {
          showError(result.data.message || 'Login gagal. Silakan coba lagi.');
          return;
        }
        window.location.href = result.data.redirect || '/';
      })
      .catch(function () { showError('Tidak dapat terhubung ke server. Coba lagi.'); });
  }

  function init() {
    if (!window.google || !google.accounts || !google.accounts.id) {
      window.setTimeout(init, 150);
      return;
    }
    google.accounts.id.initialize({ client_id: cfg.dataset.clientId, callback: onCredential });
    google.accounts.id.renderButton(document.getElementById('g-button'), {
      theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'id', width: 280
    });
  }
  init();
})();
