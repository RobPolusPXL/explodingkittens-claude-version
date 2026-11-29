const POLL_INTERVAL_MS = 1500;
const NOPE_SECONDS = 10;
const NotDecided = 0, NopeDecision = 1;

const params = new URLSearchParams(window.location.search);
const gameId = params.get("gameId");

const el = (id) => document.getElementById(id);
const gameMessage = el("message");

let game = null;          // last game state received from the backend
let previousGame = null;  // state before that, used to show what the others did
let selected = [];        // indexes of the selected cards in my hand
let busy = false;         // a request is running
let lastAutoConfirmKey = null;
let nopeKey = null;       // the Nope question that is on screen now
let nopeTimeout = null;
let lastFutureKey = "";
let lastHandKey = "";

if (Session.requireLogin()) {
  if (!gameId) {
    window.location.href = "lobby.html";
  } else {
    // Header texts of the Kittens101 version
    const intros = ["This is amazing! Prrt!", "Zoom zoom! Catch me if you can! Mrrrow!",
      "I got it! I got it! …wait—gone. Hmph!", "Best game ever! Pounce! Prrrp!", "You saw that, right? Im incredible. Meow!"];
    el("headerIntro").textContent = Session.user().userName + " · " + intros[Math.floor(Math.random() * intros.length)];
    loadGame();
    setInterval(() => { if (!busy) loadGame(); }, POLL_INTERVAL_MS);
  }
}

el("playButton").addEventListener("click", playSelectedCards);
el("drawButton").addEventListener("click", drawCard);
el("deck").addEventListener("click", drawCard);
el("nopeButton").addEventListener("click", () => answerNope("nope"));
el("notNopeButton").addEventListener("click", () => answerNope("confirm-not-noping"));
el("defuseButton").addEventListener("click", defuseKitten);
el("giveButton").addEventListener("click", giveFavorCard);
el("peek").addEventListener("click", showFuture);
el("futureClose").addEventListener("click", () => el("future").classList.add("hidden"));
el("stage").addEventListener("click", skipStage);
window.addEventListener("resize", () => { if (game) { layoutHand(); layoutSeats(); } });

// ---------- Backend calls ----------

async function loadGame() {
  try {
    const newGame = await apiFetch("/api/Games/" + gameId);
    if (!busy) applyGame(newGame); // an answer to my own action is newer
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
  if (game) {
    render(); // buttons were disabled while busy
    autoConfirmWhenWithoutNope();
  }
}

function playSelectedCards() {
  const cards = selectedCards();
  const body = { cards };
  if (needsTargetPlayer(cards)) body.targetPlayerId = el("targetPlayer").value;
  if (needsTargetCard(cards)) body.targetCard = Number(el("targetCard").value);
  sendGameAction("play-action", body);
}

function drawCard() {
  if (!canPlay() || busy) return;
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

function answerNope(action) {
  hideNopeBar();
  sendGameAction(action);
}

// ---------- State helpers ----------

function me() { return game.players.find(p => p.id === Session.user().id); }
function playerById(state, id) { return state.players.find(p => p.id === id); }
function playerName(id) {
  const player = playerById(game, id);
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

function isFavorWaitingFor(action, playerId) {
  return action && action.cards.length === 1 && action.cards[0] === Card.Favor
    && action.targetPlayerId === playerId && everybodyDecided(action)
    && !isNoped(action) && action.targetCard === null;
}
function isFavorWaitingForMe(action) { return isFavorWaitingFor(action, Session.user().id); }

function canPlay() {
  const player = me();
  return !game.hasEnded && !player.eliminated && game.playerToPlayId === player.id
    && !openAction() && !player.hasExplodingKitten;
}

function mustNope(action) {
  return action && !me().eliminated && myDecision(action) === NotDecided && hasCard(Card.Nope);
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
  if (previousGame && JSON.stringify(playerById(previousGame, me().id).cardsInHand) !== JSON.stringify(me().cardsInHand)) {
    selected = [];
  }
  showMovesOfOthers();
  render();
  flyDrawnCards();
  autoConfirmWhenWithoutNope();
}

// A drawn card visibly floats from the draw pile to the player who takes it
function flyDrawnCards() {
  if (!previousGame) return;
  const drawn = previousGame.drawPileCount - game.drawPileCount;
  if (drawn <= 0 || drawn > 5) return;
  const myId = Session.user().id;
  const handSize = (state, id) => id === myId ? playerById(state, id).cardsInHand.length : playerById(state, id).cardsInHandCount;
  let takers = game.players.filter(p => playerById(previousGame, p.id) && handSize(game, p.id) > handSize(previousGame, p.id)).map(p => p.id);
  if (takers.length === 0) takers = [previousGame.playerToPlayId];
  const from = el("deck").getBoundingClientRect();
  for (let i = 0; i < drawn; i++) {
    const id = takers[Math.min(i, takers.length - 1)];
    let target = id === myId ? el("hand") : null;
    if (!target) {
      const index = opponents().findIndex(p => p.id === id);
      target = index >= 0 ? el("seats").children[index]?.querySelector(".fan") : null;
    }
    if (!target) continue;
    const to = target.getBoundingClientRect();
    const card = document.createElement("img");
    card.src = CARD_BACK;
    card.alt = "";
    card.className = "flying-card";
    card.style.left = from.left + "px";
    card.style.top = from.top + "px";
    card.style.width = from.width + "px";
    document.body.appendChild(card);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = id === myId ? 1.2 : 0.6;
    card.animate([
      { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
      { transform: `translate(${dx / 2}px, ${dy / 2 - 60}px) rotate(-12deg) scale(${(1 + scale) / 2})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${scale})`, opacity: 0 }
    ], { duration: 900, delay: i * 180, easing: "ease-in-out", fill: "both" }).onfinish = () => card.remove();
  }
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
  const action = openAction();
  renderSeats(action);
  renderPiles();
  renderDanger();
  renderStatus(action);
  renderNopeBar(action);
  renderDefusePanel();
  renderFavorPanel(action);
  renderEndPanel();
  renderHand(action);
  renderPlayActions();
  renderFuture();
}

// Who has to do something now (used for the "denkt na…" bubble)
function playersThatMustAct(action) {
  if (game.hasEnded) return [];
  if (action) {
    if (isFavorWaitingFor(action, action.targetPlayerId)) return [action.targetPlayerId];
    return Object.entries(action.playerNopeDecisions || {}).filter(([, d]) => d === NotDecided).map(([id]) => id);
  }
  return [game.playerToPlayId];
}

// The other players, in playing order starting after me
function opponents() {
  const players = game.players;
  const myIndex = players.findIndex(p => p.id === Session.user().id);
  const result = [];
  for (let i = 1; i < players.length; i++) result.push(players[(myIndex + i) % players.length]);
  return result;
}

function renderSeats(action) {
  const acting = playersThatMustAct(action);
  const list = el("seats");
  list.innerHTML = "";
  for (const p of opponents()) {
    const li = document.createElement("li");
    li.className = "seat";
    const atTurn = p.id === game.playerToPlayId && !game.hasEnded;
    if (atTurn) li.classList.add("turn");
    if (p.eliminated) li.classList.add("out");

    const fan = document.createElement("div");
    fan.className = "fan";
    const shown = p.eliminated ? 0 : Math.min(p.cardsInHandCount, 6);
    for (let i = 0; i < shown; i++) {
      const back = createCardBack();
      back.style.setProperty("--i", i - (shown - 1) / 2);
      fan.appendChild(back);
    }
    if (!p.eliminated) {
      const count = document.createElement("span");
      count.className = "count";
      count.textContent = p.cardsInHandCount;
      fan.appendChild(count);
    }

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = p.name;
    const info = document.createElement("span");
    info.className = "tag";
    info.textContent = p.eliminated ? "ontploft" : (atTurn ? "aan zet" : "");

    li.append(fan, name, info);
    if (!p.eliminated && acting.includes(p.id)) {
      const bubble = document.createElement("span");
      bubble.className = "bubble";
      bubble.innerHTML = "denkt na<i>.</i><i>.</i><i>.</i>"; // fixed markup
      li.appendChild(bubble);
    }
    list.appendChild(li);
  }
  layoutSeats();
}

// Puts the opponents around the table: at the sides next to it and at the top above it
// (on a phone they stand in a row, see CSS)
function layoutSeats() {
  const seats = [...el("seats").children];
  if (seats.length === 0 || getComputedStyle(seats[0]).position !== "absolute") return;
  const areaElement = document.querySelector(".table-area");
  let area = areaElement.getBoundingClientRect();
  // Narrow or tall window: the table takes the full width and all opponents sit above it
  const allOnTop = area.width < area.height * 1.25;
  areaElement.classList.toggle("seats-top", allOnTop);
  areaElement.style.setProperty("--n", seats.length);
  area = areaElement.getBoundingClientRect();
  const felt = el("felt").getBoundingClientRect();
  const left = felt.left - area.left, right = felt.right - area.left;
  const top = felt.top - area.top, middle = top + felt.height / 2;
  const gap = 6;
  const places = allOnTop ? seats.map(() => "top") : { 1: ["top"], 2: ["left", "right"], 3: ["left", "top", "right"], 4: ["left", "top", "top", "right"] }[seats.length]
    || seats.map(() => "top");
  const tops = places.filter(p => p === "top").length;
  let topIndex = 0;
  seats.forEach((seat, i) => {
    const w = seat.offsetWidth, h = seat.offsetHeight;
    let x, y;
    if (places[i] === "left") { x = left - gap - w / 2; y = middle; }
    else if (places[i] === "right") { x = right + gap + w / 2; y = middle; }
    else { x = allOnTop ? area.width * (topIndex + .5) / tops : area.width * (topIndex + 1) / (tops + 1); y = top - gap - h / 2; topIndex++; }
    seat.style.setProperty("--x", x.toFixed(1) + "px");
    seat.style.setProperty("--y", y.toFixed(1) + "px");
  });
}

function renderPiles() {
  el("drawCount").textContent = game.drawPileCount;
  el("deck").disabled = !canPlay() || busy;
  el("deck").classList.toggle("can-draw", canPlay() && !busy);

  const discardTop = el("discardTop");
  const top = game.discardPile.length ? game.discardPile[game.discardPile.length - 1] : null;
  const key = game.discardPile.length + ":" + top;
  if (discardTop.dataset.key === key) return;
  discardTop.dataset.key = key;
  discardTop.innerHTML = "";
  if (top === null) {
    const empty = document.createElement("div");
    empty.className = "card empty";
    empty.textContent = "Aflegstapel";
    discardTop.appendChild(empty);
  } else {
    discardTop.appendChild(createCardElement(top));
  }
}

// Chance that the next card is an Exploding Kitten
function renderDanger() {
  const alive = game.players.filter(p => !p.eliminated);
  const inHands = alive.filter(p => p.hasExplodingKitten).length;
  const kittens = Math.max(alive.length - 1 - inHands, 0);
  const show = !game.hasEnded && game.drawPileCount > 0;
  el("danger").classList.toggle("hidden", !show);
  if (!show) return;
  const chance = Math.min(100, Math.round(kittens / game.drawPileCount * 100));
  const bar = el("dangerBar");
  bar.style.width = chance + "%";
  bar.style.background = chance >= 34 ? "var(--red)" : chance >= 15 ? "var(--coral)" : "var(--green)";
  el("dangerText").textContent = "Kans op een kitten: " + chance + "% (" + kittens + " in " + game.drawPileCount + " kaarten)";
}

function renderStatus(action) {
  const player = me();
  let text;
  if (game.hasEnded) {
    text = "Het spel is afgelopen.";
  } else if (action) {
    const waitingFor = Object.entries(action.playerNopeDecisions)
      .filter(([, d]) => d === NotDecided).map(([id]) => playerName(id));
    text = describeAction(action) + (isNoped(action) ? " (genoped)" : "") + ". ";
    if (waitingFor.length > 0) text += "Wacht op: " + waitingFor.join(", ") + ".";
    else if (action.cards[0] === Card.Favor) text += "Wacht tot " + playerName(action.targetPlayerId) + " een kaart kiest.";
  } else if (player.eliminated) {
    text = capitalize(playerName(game.playerToPlayId)) + " is aan de beurt.";
  } else if (game.playerToPlayId === player.id) {
    text = player.hasExplodingKitten
      ? "Leg de Exploding Kitten terug in de stapel."
      : "Jij bent aan de beurt. Speel kaarten of trek " + (game.pendingDraws === 1 ? "1 kaart" : game.pendingDraws + " kaarten") + ".";
  } else {
    text = capitalize(playerName(game.playerToPlayId)) + " is aan de beurt.";
  }
  el("status").textContent = text;
  el("status").classList.toggle("mine", !game.hasEnded && !action && game.playerToPlayId === player.id && !player.eliminated);
}

// ---------- Nope bar with a 10 second timer ----------

function renderNopeBar(action) {
  if (!mustNope(action)) {
    hideNopeBar();
    return;
  }
  const key = game.discardPile.length + action.playerId + JSON.stringify(action.playerNopeDecisions);
  if (key === nopeKey) return;
  nopeKey = key;

  let question;
  if (!isNoped(action)) {
    question = describeAction(action) + ". Nope spelen?";
  } else if (action.playerId === Session.user().id) {
    question = "Je actie werd genoped. Terug nopen zodat ze toch doorgaat?";
  } else {
    question = "De actie van " + playerName(action.playerId) + " werd genoped. Die Nope ongedaan maken?";
  }
  el("nopeQuestion").textContent = question;
  el("nopebar").classList.remove("hidden");

  const timer = el("nopeTimer");
  timer.style.transition = "none";
  timer.style.width = "100%";
  void timer.offsetWidth; // restart the countdown
  timer.style.transition = "width " + NOPE_SECONDS + "s linear";
  timer.style.width = "0%";

  clearTimeout(nopeTimeout);
  nopeTimeout = setTimeout(() => {
    if (nopeKey === key) answerNope("confirm-not-noping");
  }, NOPE_SECONDS * 1000);
}

function hideNopeBar() {
  clearTimeout(nopeTimeout);
  nopeTimeout = null;
  nopeKey = null;
  el("nopebar").classList.add("hidden");
}

// ---------- Panels ----------

function renderDefusePanel() {
  const player = me();
  const show = !game.hasEnded && game.playerToPlayId === player.id && player.hasExplodingKitten
    && !player.eliminated && !openAction();
  el("defusePanel").classList.toggle("hidden", !show);
  el("defuseButton").disabled = busy;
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
  el("favorQuestion").textContent = capitalize(playerName(action.playerId)) + " vraagt jou een gunst. Kies een kaart uit je hand.";
  el("giveButton").disabled = selected.length !== 1 || busy;
}

function renderEndPanel() {
  el("endPanel").classList.toggle("hidden", !game.hasEnded);
  el("outBanner").classList.toggle("hidden", game.hasEnded || !me().eliminated);
  if (!game.hasEnded) return;
  const winner = game.players.find(p => !p.eliminated);
  const iWon = winner && winner.id === Session.user().id;
  el("endPanel").classList.toggle("won", !!iWon);
  el("endText").textContent = iWon ? "Je hebt gewonnen!" : (winner ? winner.name + " heeft gewonnen" : "Het spel is afgelopen");
  el("endSub").textContent = iWon
    ? "Alle andere spelers zijn ontploft. Jij bent de laatste kat die overblijft."
    : "Iedereen behalve " + (winner ? winner.name : "één speler") + " is ontploft.";
}

// ---------- See the Future ----------

function renderFuture() {
  const future = me().futureCards || [];
  el("peek").classList.toggle("hidden", future.length === 0);
  const key = future.length ? game.discardPile.length + ":" + future.join(",") : "";
  if (key && key !== lastFutureKey) showFuture();
  lastFutureKey = key;
}

function showFuture() {
  const future = me().futureCards || [];
  if (future.length === 0) return;
  const row = el("futureRow");
  row.innerHTML = "";
  future.forEach((card, i) => {
    const figure = document.createElement("figure");
    figure.appendChild(createCardElement(card));
    const caption = document.createElement("figcaption");
    caption.textContent = i === 0 ? "1 · bovenaan" : String(i + 1);
    figure.appendChild(caption);
    row.appendChild(figure);
  });
  el("future").classList.remove("hidden");
}

// ---------- My hand ----------

function renderHand(action) {
  const hand = el("hand");
  const handKey = JSON.stringify(me().cardsInHand) + selected.join(",") + canPlay() + isFavorWaitingForMe(action) + busy;
  if (handKey === lastHandKey) return; // nothing changed: keep the DOM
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
  const selectable = (canPlay() || favorMode) && !busy;
  player.cardsInHand.forEach((card, index) => {
    const li = document.createElement("li");
    const button = createCardElement(card, "button");
    button.type = "button";
    const playable = favorMode || ![Card.Defuse, Card.Nope, Card.ExplodingKitten].includes(card);
    button.disabled = !selectable || !playable;
    if (selected.includes(index)) li.classList.add("selected");
    button.addEventListener("click", () => toggleCard(index, favorMode));
    li.appendChild(button);
    hand.appendChild(li);
  });
  layoutHand();
}

// Lets the cards overlap just enough so the whole hand always fits
function layoutHand() {
  const hand = el("hand");
  const items = [...hand.querySelectorAll("li:not(.empty)")];
  if (items.length === 0) return;
  const cardWidth = items[0].offsetWidth;
  const available = hand.clientWidth;
  const natural = cardWidth + 8;
  const step = items.length > 1 ? Math.min(natural, (available - cardWidth) / (items.length - 1)) : natural;
  hand.style.setProperty("--overlap", (step - cardWidth).toFixed(1) + "px");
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
  el("playActions").classList.toggle("hidden", me().eliminated || game.hasEnded || isFavorWaitingForMe(openAction()));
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
  drawButton.textContent = game.pendingDraws > 1 ? "Trek een kaart (nog " + game.pendingDraws + ")" : "Trek een kaart";
}

// ---------- Moves of the other players, shown big for a moment ----------

const stageQueue = [];
let stageTimer = null;

function showMovesOfOthers() {
  if (!previousGame) return;
  const myId = Session.user().id;
  const oldAction = previousGame.pendingAction;
  const newAction = game.pendingAction;

  // Cards that were played since the previous state
  const newDiscards = game.discardPile.length > previousGame.discardPile.length
    ? game.discardPile.slice(previousGame.discardPile.length) : [];
  if (newDiscards.length > 0 && newAction) {
    const sameAction = oldAction && oldAction.playerId === newAction.playerId
      && JSON.stringify(oldAction.cards) === JSON.stringify(newAction.cards)
      && !newDiscards.some(c => c === newAction.cards[0]);
    if (!sameAction && newAction.playerId !== myId) {
      queueStage(newAction.cards[0], describeAction(newAction), false);
    }
    const nopes = newDiscards.filter(c => c === Card.Nope).length;
    if (nopes > 0) {
      const nopers = Object.entries(newAction.playerNopeDecisions || {})
        .filter(([id, d]) => d === NopeDecision && id !== myId
          && !(sameAction && (oldAction.playerNopeDecisions || {})[id] === NopeDecision))
        .map(([id]) => playerName(id));
      if (nopers.length > 0) queueStage(Card.Nope, capitalize(nopers.join(" en ")) + " speelt Nope!", false);
    }
  }

  // Exploding Kittens
  for (const p of game.players) {
    const before = playerById(previousGame, p.id);
    if (!before) continue;
    const name = p.id === myId ? "Jij" : p.name;
    if (!before.eliminated && p.eliminated) {
      queueStage(Card.ExplodingKitten, p.id === myId ? "Boem! Je bent ontploft." : name + " ontploft!", true);
    } else if (!before.hasExplodingKitten && p.hasExplodingKitten && p.id !== myId) {
      queueStage(Card.ExplodingKitten, name + " trekt een Exploding Kitten…", true);
    }
  }
}

function queueStage(card, text, boom) {
  stageQueue.push({ card, text, boom });
  if (!stageTimer) nextStage();
}

function nextStage() {
  const item = stageQueue.shift();
  if (!item) {
    stageTimer = null;
    el("stage").classList.add("hidden");
    return;
  }
  el("stageImage").src = cardImage(item.card);
  el("stageImage").alt = cardName(item.card);
  el("stageText").textContent = item.text;
  const stage = el("stage");
  stage.classList.remove("hidden", "pop");
  void stage.offsetWidth; // restart the animation
  stage.classList.add("pop");
  if (item.boom) {
    document.body.classList.remove("boom");
    void document.body.offsetWidth;
    document.body.classList.add("boom");
  }
  stageTimer = setTimeout(nextStage, item.boom ? 2400 : 1700);
}

function skipStage() {
  clearTimeout(stageTimer);
  nextStage();
}
