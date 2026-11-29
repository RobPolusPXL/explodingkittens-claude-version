const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const POLL_INTERVAL_MS = 2000;

const lobbyMessage = document.getElementById("message");
const totalPlayersSelect = document.getElementById("totalPlayers");
const computerPlayersSelect = document.getElementById("computerPlayers");
const tableList = document.getElementById("tableList");
const searchView = document.getElementById("searchView");
const waitingView = document.getElementById("waitingView");
const seatCount = document.getElementById("seatCount");
const seatList = document.getElementById("seatList");

let pollTimer = null;

// Header texts of the Kittens101 version
const TITLES = { search: "lobby browser", waiting: "lobby tafel" };
const INTROS = { search: "Miauwkes, ", waiting: "Hiiiisssss, " };
function setHeader(view) {
  document.getElementById("headerTitle").textContent = TITLES[view];
  document.getElementById("headerIntro").textContent = INTROS[view] + Session.user().userName;
}

if (Session.requireLogin()) {
  fillComputerPlayerOptions();
  const myTableId = sessionStorage.getItem("tableId");
  if (myTableId) {
    showWaitingView(myTableId);
  } else {
    showSearchView();
  }
}

document.getElementById("newTableNav").addEventListener("click", (event) => {
  event.preventDefault();
  if (!searchView.classList.contains("hidden")) createTable();
});
document.getElementById("leaveTableNav").addEventListener("click", (event) => {
  event.preventDefault();
  if (!waitingView.classList.contains("hidden")) leaveTable();
});

document.getElementById("logoutButton").addEventListener("click", (event) => {
  event.preventDefault();
  Session.clear();
  sessionStorage.removeItem("tableId");
  window.location.href = "index.html";
});

totalPlayersSelect.addEventListener("change", () => {
  fillComputerPlayerOptions();
  loadTables();
});
computerPlayersSelect.addEventListener("change", loadTables);
document.getElementById("createButton").addEventListener("click", createTable);
document.getElementById("leaveButton").addEventListener("click", leaveTable);

// The user picks the total number of players and how many of them are computers.
// The backend expects the number of human players and the number of computer players.
function getPreferences() {
  const total = Number(totalPlayersSelect.value);
  const computers = Number(computerPlayersSelect.value);
  return { numberOfPlayers: total - computers, numberOfArtificialPlayers: computers };
}

function fillComputerPlayerOptions() {
  const total = Number(totalPlayersSelect.value);
  const previous = Number(computerPlayersSelect.value || 0);
  computerPlayersSelect.innerHTML = "";
  for (let i = 0; i <= total - 1; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = i;
    computerPlayersSelect.appendChild(option);
  }
  computerPlayersSelect.value = Math.min(previous, total - 1);
}

function showSearchView() {
  stopPolling();
  waitingView.classList.add("hidden");
  searchView.classList.remove("hidden");
  setHeader("search");
  loadTables();
  pollTimer = setInterval(loadTables, POLL_INTERVAL_MS * 2);
}

async function loadTables() {
  const preferences = getPreferences();
  const query = new URLSearchParams({
    NumberOfPlayers: preferences.numberOfPlayers,
    NumberOfArtificialPlayers: preferences.numberOfArtificialPlayers
  });
  try {
    const tables = await apiFetch("/api/Tables/with-available-seats?" + query);
    renderTables(tables);
  } catch (error) {
    showMessage(lobbyMessage, error.message);
  }
}

function renderTables(tables) {
  tableList.innerHTML = "";
  if (tables.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Geen tafels met deze instellingen. Maak een nieuwe tafel.";
    tableList.appendChild(li);
    return;
  }
  for (const table of tables) {
    const total = totalSeats(table);
    const li = document.createElement("li");

    const info = document.createElement("span");
    const owner = table.seatedPlayers[0] ? table.seatedPlayers[0].name : "Lege tafel";
    info.textContent = "Tafel van " + owner + " · ";
    const seats = document.createElement("span");
    seats.className = "seats";
    seats.textContent = table.seatedPlayers.length + " / " + total + " bezet";
    info.appendChild(seats);

    const joinButton = document.createElement("button");
    joinButton.textContent = "Aanschuiven";
    joinButton.addEventListener("click", () => joinTable(table.id));

    li.append(info, joinButton);
    tableList.appendChild(li);
  }
}

async function createTable() {
  clearMessage(lobbyMessage);
  try {
    const table = await apiFetch("/api/Tables", { method: "POST", body: getPreferences() });
    enterTable(table);
  } catch (error) {
    showMessage(lobbyMessage, error.message);
  }
}

async function joinTable(tableId) {
  clearMessage(lobbyMessage);
  try {
    const table = await apiFetch("/api/Tables/" + tableId + "/join", { method: "POST" });
    enterTable(table);
  } catch (error) {
    showMessage(lobbyMessage, error.message);
    loadTables();
  }
}

function enterTable(table) {
  sessionStorage.setItem("tableId", table.id);
  if (table.gameId && table.gameId !== EMPTY_GUID) {
    goToGame(table);
    return;
  }
  showWaitingView(table.id, table);
}

function showWaitingView(tableId, table) {
  stopPolling();
  searchView.classList.add("hidden");
  waitingView.classList.remove("hidden");
  setHeader("waiting");
  if (table) renderWaitingTable(table);
  refreshWaitingTable(tableId);
  pollTimer = setInterval(() => refreshWaitingTable(tableId), POLL_INTERVAL_MS);
}

async function refreshWaitingTable(tableId) {
  try {
    const table = await apiFetch("/api/Tables/" + tableId);
    if (table.gameId && table.gameId !== EMPTY_GUID) {
      goToGame(table);
      return;
    }
    renderWaitingTable(table);
  } catch (error) {
    // The table no longer exists (e.g. it expired): back to the search view
    sessionStorage.removeItem("tableId");
    showMessage(lobbyMessage, error.message);
    showSearchView();
  }
}

function renderWaitingTable(table) {
  const total = totalSeats(table);
  seatCount.textContent = table.seatedPlayers.length + " / " + total;
  seatList.innerHTML = "";
  const me = Session.user();
  for (const player of table.seatedPlayers) {
    const li = document.createElement("li");
    li.textContent = player.name + (player.id === me.id ? " (jij)" : "");
    seatList.appendChild(li);
  }
  for (let i = table.seatedPlayers.length; i < total; i++) {
    const li = document.createElement("li");
    li.className = "free";
    li.textContent = "Vrije plaats";
    seatList.appendChild(li);
  }
}

async function leaveTable() {
  const tableId = sessionStorage.getItem("tableId");
  clearMessage(lobbyMessage);
  try {
    await apiFetch("/api/Tables/" + tableId + "/leave", { method: "POST" });
  } catch (error) {
    showMessage(lobbyMessage, error.message);
  }
  sessionStorage.removeItem("tableId");
  showSearchView();
}

function goToGame(table) {
  stopPolling();
  sessionStorage.removeItem("tableId");
  window.location.href = "game.html?gameId=" + table.gameId + "&tableId=" + table.id;
}

function totalSeats(table) {
  return table.preferences.numberOfPlayers + table.preferences.numberOfArtificialPlayers;
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}
