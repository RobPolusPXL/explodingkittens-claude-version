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

const isCatCard = (card) => card >= 100;
const cardName = (card) => (CARD_INFO[card] ? CARD_INFO[card].name : "Kaart " + card);

// Builds the face of a card (a <button> in the hand, a <div> elsewhere)
function createCardElement(card, tagName = "div") {
  const element = document.createElement(tagName);
  element.className = "card" + (isCatCard(card) ? " cat" : "") + (card === Card.ExplodingKitten ? " kitten" : "");
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = cardName(card);
  const effect = document.createElement("span");
  effect.className = "effect";
  effect.textContent = CARD_INFO[card] ? CARD_INFO[card].effect : "";
  element.append(name, effect);
  return element;
}
