// Card values as the backend sends them (enum ExplodingKittens.Core.CardAggregate.Card)
const Card = {
  ExplodingKitten: 0, Defuse: 1, Skip: 2, Attack: 3, Favor: 4, Shuffle: 5, SeeTheFuture: 6, Nope: 7,
  BeardCat: 100, Cattermelon: 101, HairyPotatoCat: 102, RainbowRalphingCat: 103, TacoCat: 104
};

const CARD_INFO = {
  0: { name: "Exploding Kitten", effect: "Zonder ontmantelkaart lig je eruit." },
  1: { name: "Defuse", effect: "Ontmantelt een Exploding Kitten." },
  2: { name: "Skip", effect: "Beëindig je beurt zonder te trekken." },
  3: { name: "Attack", effect: "Volgende speler trekt 2 keer." },
  4: { name: "Favor", effect: "Een speler geeft jou een kaart naar keuze." },
  5: { name: "Shuffle", effect: "Schud de trekstapel." },
  6: { name: "See the Future", effect: "Bekijk de bovenste 3 kaarten." },
  7: { name: "Nope", effect: "Stop een actie (behalve Defuse)." },
  100: { name: "Beard Cat", effect: "2 gelijke: willekeurige kaart. 3: kaart naar keuze." },
  101: { name: "Cattermelon", effect: "2 gelijke: willekeurige kaart. 3: kaart naar keuze." },
  102: { name: "Hairy Potato Cat", effect: "2 gelijke: willekeurige kaart. 3: kaart naar keuze." },
  103: { name: "Rainbow-Ralphing Cat", effect: "2 gelijke: willekeurige kaart. 3: kaart naar keuze." },
  104: { name: "Taco Cat", effect: "2 gelijke: willekeurige kaart. 3: kaart naar keuze." }
};

// Every card type gets its own colour, like the real deck
const CARD_STYLE = {
  0: "c-kitten", 1: "c-defuse", 2: "c-skip", 3: "c-attack", 4: "c-favor", 5: "c-shuffle", 6: "c-future", 7: "c-nope",
  100: "c-cat1", 101: "c-cat2", 102: "c-cat3", 103: "c-cat4", 104: "c-cat5"
};

// A simple cat head (own drawing), used on the back of the cards and on the Exploding Kitten
const CAT_SVG = '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M8 4 L22 18 Q32 14 42 18 L56 4 L56 34 Q56 52 32 52 Q8 52 8 34 Z" fill="currentColor"/>'
  + '<circle cx="23" cy="32" r="4" fill="var(--eye, #fff)"/><circle cx="41" cy="32" r="4" fill="var(--eye, #fff)"/>'
  + '<path d="M29 40 L32 43 L35 40" stroke="var(--eye, #fff)" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';

const isCatCard = (card) => card >= 100;
const cardName = (card) => (CARD_INFO[card] ? CARD_INFO[card].name : "Kaart " + card);

// Builds the face of a card (a <button> in the hand, a <div> elsewhere)
function createCardElement(card, tagName = "div") {
  const element = document.createElement(tagName);
  element.className = "card " + (CARD_STYLE[card] || "");
  if (card === Card.ExplodingKitten || isCatCard(card)) {
    const picture = document.createElement("span");
    picture.className = "picture";
    picture.innerHTML = CAT_SVG; // fixed markup from this file, no user data
    element.appendChild(picture);
  }
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = cardName(card);
  const effect = document.createElement("span");
  effect.className = "effect";
  effect.textContent = CARD_INFO[card] ? CARD_INFO[card].effect : "";
  element.append(name, effect);
  return element;
}
