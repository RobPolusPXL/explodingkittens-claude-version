const registerForm = document.getElementById("registerForm");
const registerMessage = document.getElementById("message");
const registerButton = document.getElementById("registerButton");

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage(registerMessage);

  const email = document.getElementById("email").value.trim();
  const userName = document.getElementById("userName").value.trim();
  const password = document.getElementById("password").value;
  const passwordRepeat = document.getElementById("passwordRepeat").value;
  const birthDate = document.getElementById("birthDate").value;

  if (!email || !userName || !password || !passwordRepeat || !birthDate) {
    showMessage(registerMessage, "Vul alle velden in.");
    return;
  }
  if (password !== passwordRepeat) {
    showMessage(registerMessage, "De wachtwoorden komen niet overeen.");
    return;
  }
  if (password.length < 6) {
    showMessage(registerMessage, "Het wachtwoord moet minstens 6 tekens lang zijn.");
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (birthDate > today) {
    showMessage(registerMessage, "De geboortedatum kan niet in de toekomst liggen.");
    return;
  }

  registerButton.disabled = true;
  try {
    await apiFetch("/api/Authentication/register", {
      method: "POST",
      body: { email, userName, password, birthDate }
    });
    window.location.href = "index.html?email=" + encodeURIComponent(email);
  } catch (error) {
    showMessage(registerMessage, error.message);
  } finally {
    registerButton.disabled = false;
  }
});
