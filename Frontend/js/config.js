// Address of the backend: locally the API runs on https://localhost:5051 (Kestrel profile),
// everywhere else the frontend uses the backend on Azure.
const IS_LOCAL = ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
const API_BASE_URL = IS_LOCAL
  ? "https://localhost:5051"
  : "https://explodingkittens-rob-api-f7eaanabdkfgc6c8.swedencentral-01.azurewebsites.net";

// The login is kept per browser tab (sessionStorage), so you can play with several accounts in different tabs.
const Session = {
  save(accessPass) {
    sessionStorage.setItem("token", accessPass.token);
    sessionStorage.setItem("user", JSON.stringify(accessPass.user));
  },
  token() { return sessionStorage.getItem("token"); },
  user() {
    const raw = sessionStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  },
  clear() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
  },
  requireLogin() {
    if (!this.token()) {
      window.location.href = "index.html";
      return false;
    }
    return true;
  }
};

// Calls the API and returns the parsed JSON (or null). Throws an Error with a readable message when the call fails.
async function apiFetch(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = Session.token();
  if (token) headers["Authorization"] = "Bearer " + token;

  let response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });
  } catch {
    throw new Error("De server is niet bereikbaar. Draait de backend op " + API_BASE_URL + "?");
  }

  if (response.status === 401) {
    if (options.allowUnauthorized) throw new Error("Ongeldige inloggegevens.");
    Session.clear();
    window.location.href = "index.html";
    throw new Error("Je bent niet (meer) ingelogd.");
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(readErrorMessage(data, response.status));
  }
  return data;
}

function readErrorMessage(data, status) {
  if (data && data.message) return data.message;
  if (data && data.errors) {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  if (data && data.title) return data.title;
  if (status === 404) return "Niet gevonden.";
  return "Er ging iets mis (status " + status + ").";
}

function showMessage(element, text, type = "error") {
  element.textContent = text;
  element.className = "message " + type;
}

function clearMessage(element) {
  element.textContent = "";
}
