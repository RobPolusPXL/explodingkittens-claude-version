const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("message");
const loginButton = document.getElementById("loginButton");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

// Coming from the registration page: the e-mail address is already filled in
const registeredEmail = new URLSearchParams(window.location.search).get("email");
if (registeredEmail) {
  emailInput.value = registeredEmail;
  showMessage(loginMessage, "Je account is aangemaakt. Log in met je wachtwoord.", "info");
  passwordInput.focus();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage(loginMessage);

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    showMessage(loginMessage, "Vul je e-mailadres en wachtwoord in.");
    return;
  }

  loginButton.disabled = true;
  try {
    const accessPass = await apiFetch("/api/Authentication/token", {
      method: "POST",
      body: { email, password },
      allowUnauthorized: true
    });
    Session.save(accessPass);
    window.location.href = "lobby.html";
  } catch (error) {
    showMessage(loginMessage, error.message);
  } finally {
    loginButton.disabled = false;
  }
});
