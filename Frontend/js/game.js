const POLL_INTERVAL_MS = 1500;
const NotDecided = 0, NopeDecision = 1;

const params = new URLSearchParams(window.location.search);
const gameId = params.get("gameId");

const el = (id) => document.getElementById(id);
const gameMessage = el("message");

let game = null;          // last game state received from the backend
let previousGame = null;  // state before that, used to write the log
let selected = [];        // indexes of the selected cards in my hand
let busy = false;         // a request is running
let lastAutoConfirmKey = null;

el("backPicture").innerHTML = CAT_SVG; // fixed markup from cards.js

if (Session.requireLogin()) {
  if (!gameId) {
    window.location.href = "lobby.html";
  } else {
    el("who").textContent = Session.user().userName;
    loadGame();
    setInterval(() => { if (!busy) loadGame(); }, POLL_INTERVAL_MS);
  }
}

el("playButton").addEventListener("click", playSelectedCards);
el("drawButton").addEventListener("click", drawCard);
el("nopeButton").addEventListener("click", () => sendGameAction("nope"));
el("notNopeButton").addEventListener("click", () => sendGameAction("confirm-not-noping"));
el("defuseButton").addEventListener("click", defuseKitten);
el("giveButton").addEventListener("click", giveFavorCard);

// ---------- Backend calls ----------

async function loadGame() {
  try {
    const newGame = await apiFetch("/api/Games/" + gameId);
    applyGame(newGame);
  } catch (error) {
    showMessage(gameMessage, error.message);
  }
}

async function sendGameAction(action, body) {
  if (busy) return;
  busy = true;
  clearMessage(gameMessage);
  try {
    const newGame = await apiFetch("/api/Games/" + gameId + "/" + action, { method: "POST", body: body || {} });
    selected = [];
    applyGame(newGame);
  } catch (error) {
    showMessage(gameMessage, error.message);
  } finally {
    busy = false;
  }
  // A decision that was postponed because a request was running
  if (game) autoConfirmWhenWithoutNope();
}

function playSelectedCards() {
  const cards = selectedCards();
  const body = { cards };
  if (needsTargetPlayer(cards)) body.targetPlayerId = el("targetPlayer").value;
  if (needsTargetCard(cards)) body.targetCard = Number(el("targetCard").value);
  sendGameAction("play-action", body);
}

function drawCard() {
  sendGameAction("draw-card");
}

function defuseKitten() {
  const position = Number(el("defusePosition").value);
  sendGameAction("play-action", { cards: [Card.Defuse], targetCard: Card.ExplodingKitten, drawPileIndex: position });
}

function giveFavorCard() {
  const cards = selectedCards();
  if (cards.length !== 1) return;
  sendGameAction("select-card-to-give-as-a-favor", { card: cards[0] });
}

// ---------- State helpers ----------

function me() { return game.players.find(p => p.id === Session.user().id); }
function playerName(id) {
  const player = game.players.find(p => p.id === id);
  if (!player) return "?";
  return player.id === Session.user().id ? "jij" : player.name;
}
// "jij" as subject, "jou" as object ("steelt een kaart van jou")
function playerObject(id) { return id === Session.user().id ? "jou" : playerName(id); }

function openAction() {
  const action = game.pendingAction;
  return action && !action.isExecuted ? action : null;
}
function decisions(action) { return Object.values(action.playerNopeDecisions || {}); }
function isNoped(action) { return decisions(action).includes(NopeDecision); }
function everybodyDecided(action) { return !decisions(action).includes(NotDecided); }
function myDecision(action) { return (action.playerNopeDecisions || {})[Session.user().id]; }
function hasCard(card) { return me().cardsInHand.includes(card); }

function isFavorWaitingForMe(action) {
  return action && action.cards.length === 1 && action.cards[0] === Card.Favor
    && action.targetPlayerId === Session.user().id && everybodyDecided(action)
    && !isNoped(action) && action.targetCard === null;
}

function canPlay() {
  const player = me();
  return !game.hasEnded && !player.eliminated && game.playerToPlayId === player.id
    && !openAction() && !player.hasExplodingKitten;
}

function selectedCards() { return selected.map(i => me().cardsInHand[i]); }

function needsTargetPlayer(cards) {
  return (cards.length === 1 && cards[0] === Card.Favor) || (cards.length >= 2 && isCatCard(cards[0]));
}
function needsTargetCard(cards) { return cards.length === 3 && isCatCard(cards[0]); }

// Mirrors the rules of the backend so the play button is only active for a valid combination
function isValidCombination(cards) {
  if (cards.length === 0) return false;
  if (cards.length === 1) {
    return [Card.Skip, Card.Attack, Card.Favor, Card.Shuffle, Card.SeeTheFuture].includes(cards[0]);
  }
  return (cards.length === 2 || cards.length === 3) && isCatCard(cards[0]) && cards.every(c => c === cards[0]);
}

function capitalize(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

function describeAction(action) {
  return capitalize(describeActionText(action));
}

function describeActionText(action) {
  const actor = playerName(action.playerId);
  const target = action.targetPlayerId ? playerName(action.targetPlayerId) : "";
  const targetObject = action.targetPlayerId ? playerObject(action.targetPlayerId) : "";
  const first = action.cards[0];
  if (first === Card.Defuse) return actor + " ontmantelt een Exploding Kitten";
  if (first === Card.Attack) return actor + " speelt Attack: de volgende speler moet 2 keer trekken";
  if (first === Card.Skip) return actor + " speelt Skip";
  if (first === Card.Shuffle) return actor + " speelt Shuffle";
  if (first === Card.SeeTheFuture) return actor + " speelt See the Future";
  if (first === Card.Favor) return actor + " speelt Favor: " + target + " moet een kaart geven";
  if (action.cards.length === 2) return actor + " speelt 2× " + cardName(first) + " en steelt een willekeurige kaart van " + targetObject;
  if (action.cards.length === 3) return actor + " speelt 3× " + cardName(first) + " en vraagt " + targetObject + " om een " + cardName(action.targetCard);
  return actor + " speelt " + action.cards.map(cardName).join(", ");
}

// ---------- Rendering ----------

function applyGame(newGame) {
  previousGame = game;
  game = newGame;
  if (!me()) {
    showMessage(gameMessage, "Je speelt niet mee in dit spel.");
    return;
  }
  // Selection indexes are no longer valid when the hand changed
  if (previousGame && JSON.stringify(previousGame.players.find(p => p.id === me().id).cardsInHand) !== JSON.stringify(me().cardsInHand)) {
    selected = [];
  }
  writeLog();
  render();
  autoConfirmWhenWithoutNope();
}

// Only players with a Nope card are asked (US9); for the others "not noping" is confirmed automatically
function autoConfirmWhenWithoutNope() {
  const action = openAction();
  if (busy || !action || me().eliminated || myDecision(action) !== NotDecided || hasCard(Card.Nope)) return;
  const key = game.discardPile.length + JSON.stringify(action.playerNopeDecisions);
  if (key === lastAutoConfirmKey) return;
  lastAutoConfirmKey = key;
  sendGameAction("confirm-not-noping");
}

function render() {
  const player = me();
  const action = openAction();

  renderPlayers();
  el("drawCount").textContent = game.drawPileCount;

  const discardTop = el("discardTop");
  discardTop.innerHTML = "";
  if (game.discardPile.length === 0) {
    const empty = document.createElement("div");
    empty.className = "card empty";
    empty.textContent = "Leeg";
    discardTop.appendChild(empty);
  } else {
    discardTop.appendChild(createCardElement(game.discardPile[game.discardPile.length - 1]));
  }

  const future = player.futureCards || [];
  el("futurePile").classList.toggle("hidden", future.length === 0);
  el("futureCards").replaceChildren(...future.map(c => createCardElement(c)));

  renderStatus(action);
  renderNopePanel(action);
  renderDefusePanel();
  renderFavorPanel(action);
  renderEndPanel();
  renderHand(action);
  renderPlayActions();
}

function renderPlayers() {
  const list = el("players");
  list.innerHTML = "";
  for (const p of game.players) {
    const li = document.createElement("li");
    if (p.id === game.playerToPlayId && !game.hasEnded) li.classList.add("turn");
    if (p.eliminated) li.classList.add("out");
    const name = document.createElement("strong");
    name.textContent = p.name + (p.id === Session.user().id ? " (jij)" : "");
    const count = document.createElement("span");
    count.className = "count";
    count.textContent = p.eliminated ? "ontploft" : p.cardsInHandCount + " kaarten";
    li.append(name, count);
    list.appendChild(li);
  }
}

function renderStatus(action) {
  const player = me();
  let text;
  if (game.hasEnded) {
    text = "Het spel is afgelopen.";
  } else if (player.eliminated) {
    text = playerName(game.playerToPlayId) === "jij" ? "" : capitalize(playerName(game.playerToPlayId)) + " is aan de beurt.";
  } else if (action) {
    const waitingFor = Object.entries(action.playerNopeDecisions)
      .filter(([, d]) => d === NotDecided).map(([id]) => playerName(id));
    text = describeAction(action) + (isNoped(action) ? " (genoped)" : "") + ". ";
    if (waitingFor.length > 0) text += "Wacht op: " + waitingFor.join(", ") + ".";
    else if (action.cards[0] === Card.Favor) text += "Wacht tot " + playerName(action.targetPlayerId) + " een kaart kiest.";
  } else if (game.playerToPlayId === player.id) {
    text = player.hasExplodingKitten
      ? "Leg de Exploding Kitten terug in de stapel."
      : "Jij bent aan de beurt. Speel kaarten of trek " + (game.pendingDraws === 1 ? "1 kaart" : game.pendingDraws + " kaarten") + ".";
  } else {
    text = capitalize(playerName(game.playerToPlayId)) + " is aan de beurt.";
  }
  el("status").textContent = text;
}

function renderNopePanel(action) {
  const show = action && !me().eliminated && myDecision(action) === NotDecided && hasCard(Card.Nope);
  el("nopePanel").classList.toggle("hidden", !show);
  if (!show) return;
  let question;
  if (!isNoped(action)) {
    question = describeAction(action) + ". Wil je een Nope spelen?";
  } else if (action.playerId === Session.user().id) {
    question = "Je actie werd genoped. Wil je terug een Nope spelen zodat ze toch doorgaat?";
  } else {
    question = "De actie van " + playerName(action.playerId) + " werd genoped. Wil je die Nope ongedaan maken met je eigen Nope?";
  }
  el("nopeQuestion").textContent = question;
}

function renderDefusePanel() {
  const player = me();
  const show = !game.hasEnded && game.playerToPlayId === player.id && player.hasExplodingKitten
    && !player.eliminated && !openAction();
  el("defusePanel").classList.toggle("hidden", !show);
  if (!show) return;
  const select = el("defusePosition");
  const positions = Math.max(game.drawPileCount, 1);
  if (select.options.length !== positions) {
    select.innerHTML = "";
    for (let i = 0; i < positions; i++) {
      const option = document.createElement("option");
      option.value = i;
      option.textContent = i === 0 ? "Bovenaan (volgende kaart)" : (i === positions - 1 ? "Onderaan" : "Positie " + (i + 1));
      select.appendChild(option);
    }
    select.value = Math.floor(Math.random() * positions);
  }
}

function renderFavorPanel(action) {
  const show = isFavorWaitingForMe(action);
  el("favorPanel").classList.toggle("hidden", !show);
  if (!show) return;
  el("favorQuestion").textContent = playerName(action.playerId) + " vraagt jou een gunst: geef een kaart naar keuze.";
  el("giveButton").disabled = selected.length !== 1 || busy;
}

function renderEndPanel() {
  const endPanel = el("endPanel");
  endPanel.classList.toggle("hidden", !game.hasEnded);
  el("outBanner").classList.toggle("hidden", game.hasEnded || !me().eliminated);
  if (!game.hasEnded) return;
  const winner = game.players.find(p => !p.eliminated);
  const iWon = winner && winner.id === Session.user().id;
  endPanel.classList.toggle("won", !!iWon);
  el("endText").textContent = iWon ? "Je hebt gewonnen!" : (winner ? winner.name + " heeft gewonnen" : "Het spel is afgelopen");
  el("endSub").textContent = iWon
    ? "Alle andere spelers zijn ontploft. Jij bent de laatste kat die overblijft."
    : "Iedereen behalve " + (winner ? winner.name : "één speler") + " is ontploft.";
}

let lastHandKey = "";
function renderHand(action) {
  const hand = el("hand");
  const handKey = JSON.stringify(me().cardsInHand) + selected.join(",") + canPlay() + isFavorWaitingForMe(action);
  if (handKey === lastHandKey) return; // nothing changed: keep the DOM (and avoid replaying the animation)
  lastHandKey = handKey;
  hand.innerHTML = "";
  const player = me();
  if (player.eliminated) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Je hebt geen kaarten meer.";
    hand.appendChild(li);
    return;
  }
  const favorMode = isFavorWaitingForMe(action);
  const selectable = canPlay() || favorMode;
  player.cardsInHand.forEach((card, index) => {
    const li = document.createElement("li");
    const button = createCardElement(card, "button");
    button.type = "button";
    const playable = favorMode || ![Card.Defuse, Card.Nope, Card.ExplodingKitten].includes(card);
    button.disabled = !selectable || !playable;
    if (selected.includes(index)) button.classList.add("selected");
    button.addEventListener("click", () => toggleCard(index, favorMode));
    li.appendChild(button);
    hand.appendChild(li);
  });
}

function toggleCard(index, singleOnly) {
  if (selected.includes(index)) {
    selected = selected.filter(i => i !== index);
  } else {
    selected = singleOnly ? [index] : [...selected, index];
  }
  render();
}

function renderPlayActions() {
  const playing = canPlay();
  el("playActions").classList.toggle("hidden", me().eliminated || game.hasEnded);
  const cards = selectedCards();

  const showTargetPlayer = playing && needsTargetPlayer(cards);
  el("targetPlayerLabel").classList.toggle("hidden", !showTargetPlayer);
  if (showTargetPlayer) {
    const select = el("targetPlayer");
    const current = select.value;
    select.innerHTML = "";
    for (const p of game.players.filter(p => p.id !== Session.user().id && !p.eliminated)) {
      const option = document.createElement("option");
      option.value = p.id;
      option.textContent = p.name + " (" + p.cardsInHandCount + " kaarten)";
      select.appendChild(option);
    }
    if ([...select.options].some(o => o.value === current)) select.value = current;
  }

  const showTargetCard = playing && needsTargetCard(cards);
  el("targetCardLabel").classList.toggle("hidden", !showTargetCard);
  const cardSelect = el("targetCard");
  if (showTargetCard && cardSelect.options.length === 0) {
    for (const value of Object.keys(CARD_INFO).map(Number).filter(c => c !== Card.ExplodingKitten)) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = cardName(value);
      cardSelect.appendChild(option);
    }
  }

  el("playButton").disabled = !playing || busy || !isValidCombination(cards);
  const drawButton = el("drawButton");
  drawButton.disabled = !playing || busy;
  drawButton.textContent = game.pendingDraws > 1
    ? "Kaart trekken (nog " + game.pendingDraws + " te trekken)"
    : "Kaart trekken en beurt beëindigen";
}

// Compares the previous and the new state and writes what happened in the log
function writeLog() {
  if (!previousGame) return;
  const entries = [];
  const newDiscards = game.discardPile.slice(previousGame.discardPile.length);
  const oldAction = previousGame.pendingAction;
  const newAction = game.pendingAction;
  const actionChanged = newAction && (!oldAction || newDiscards.length > 0
    && JSON.stringify(oldAction.cards) + oldAction.playerId !== JSON.stringify(newAction.cards) + newAction.playerId);
  if (actionChanged || (newAction && newDiscards.length > 0 && !newDiscards.includes(Card.Nope))) {
    entries.push(describeAction(newAction) + ".");
  }
  const nopes = newDiscards.filter(c => c === Card.Nope).length;
  if (nopes > 0) entries.push(nopes === 1 ? "Er werd een Nope gespeeld." : nopes + " Nope-kaarten gespeeld.");

  for (const p of game.players) {
    const before = previousGame.players.find(q => q.id === p.id);
    if (before && !before.eliminated && p.eliminated) {
      entries.push(playerName(p.id) + " trok een Exploding Kitten zonder ontmantelkaart en ligt eruit.");
      document.body.classList.remove("boom");
      void document.body.offsetWidth; // restart the animation
      document.body.classList.add("boom");
    }
    if (before && !before.hasExplodingKitten && p.hasExplodingKitten && !p.eliminated) {
      entries.push(playerName(p.id) + " trok een Exploding Kitten en speelt een ontmantelkaart.");
    }
  }
  if (previousGame.playerToPlayId !== game.playerToPlayId && !game.hasEnded) {
    entries.push("Aan de beurt: " + playerName(game.playerToPlayId) + ".");
  }

  const log = el("log");
  for (const text of entries) {
    const li = document.createElement("li");
    li.textContent = capitalize(text);
    log.prepend(li);
  }
  while (log.children.length > 40) log.lastChild.remove();
}
