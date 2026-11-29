// Card values as the backend sends them (enum ExplodingKittens.Core.CardAggregate.Card)
const Card = {
  ExplodingKitten: 0, Defuse: 1, Skip: 2, Attack: 3, Favor: 4, Shuffle: 5, SeeTheFuture: 6, Nope: 7,
  BeardCat: 100, Cattermelon: 101, HairyPotatoCat: 102, RainbowRalphingCat: 103, TacoCat: 104
};

// Name, short explanation and image of every card
const CARD_INFO = {
  0: { name: "Exploding Kitten", effect: "Zonder ontmantelkaart lig je eruit.", image: "explodingkitten" },
  1: { name: "Defuse", effect: "Ontmantelt een Exploding Kitten.", image: "defuse" },
  2: { name: "Skip", effect: "Je beurt eindigt zonder te trekken.", image: "skip" },
  3: { name: "Attack", effect: "De volgende speler moet 2 keer trekken.", image: "attack" },
  4: { name: "Favor", effect: "Een speler geeft jou een kaart naar keuze.", image: "favor" },
  5: { name: "Shuffle", effect: "De trekstapel wordt geschud.", image: "shuffle" },
  6: { name: "See the Future", effect: "Je ziet de bovenste 3 kaarten.", image: "seethefuture" },
  7: { name: "Nope", effect: "Stopt een actie (behalve Defuse).", image: "nope" },
  100: { name: "Beard Cat", effect: "2 gelijke: willekeurige kaart stelen. 3: kaart naar keuze.", image: "beardcat" },
  101: { name: "Cattermelon", effect: "2 gelijke: willekeurige kaart stelen. 3: kaart naar keuze.", image: "cattermelon" },
  102: { name: "Hairy Potato Cat", effect: "2 gelijke: willekeurige kaart stelen. 3: kaart naar keuze.", image: "hairypotatocat" },
  103: { name: "Rainbow Ralphing Cat", effect: "2 gelijke: willekeurige kaart stelen. 3: kaart naar keuze.", image: "rainbowralphingcat" },
  104: { name: "Taco Cat", effect: "2 gelijke: willekeurige kaart stelen. 3: kaart naar keuze.", image: "tacocat" }
};

const CARD_BACK = "assets/cards/back.jpeg";

const isCatCard = (card) => card >= 100;
const cardName = (card) => (CARD_INFO[card] ? CARD_INFO[card].name : "Kaart " + card);
const cardImage = (card) => (CARD_INFO[card] ? "assets/cards/" + CARD_INFO[card].image + ".jpg" : CARD_BACK);

// Builds a card (a <button> in the hand, a <div> elsewhere)
function createCardElement(card, tagName = "div") {
  const element = document.createElement(tagName);
  element.className = "card";
  element.title = cardName(card) + (CARD_INFO[card] ? ": " + CARD_INFO[card].effect : "");
  const image = document.createElement("img");
  image.src = cardImage(card);
  image.alt = cardName(card);
  image.draggable = false;
  element.appendChild(image);
  return element;
}

function createCardBack() {
  const element = document.createElement("div");
  element.className = "card back";
  const image = document.createElement("img");
  image.src = CARD_BACK;
  image.alt = "";
  image.draggable = false;
  element.appendChild(image);
  return element;
}
