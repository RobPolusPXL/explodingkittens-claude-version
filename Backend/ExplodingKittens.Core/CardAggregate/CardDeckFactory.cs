using ExplodingKittens.Core.CardAggregate.Contracts;

namespace ExplodingKittens.Core.CardAggregate;

/// <inheritdoc cref="ICardDeckFactory"/>
internal class CardDeckFactory : ICardDeckFactory
{
    public ICardDeck CreateStandardDeckWithoutExplodingKittens(int numberOfPlayers)
    {
        if (numberOfPlayers < 2 || numberOfPlayers > 5)
        {
            throw new InvalidOperationException("A game needs between 2 and 5 players.");
        }

        var cards = new List<Card>();
        AddCards(cards, Card.Attack, 4);
        AddCards(cards, Card.Favor, 4);
        AddCards(cards, Card.Skip, 4);
        AddCards(cards, Card.Shuffle, 4);
        AddCards(cards, Card.Nope, 5);
        AddCards(cards, Card.SeeTheFuture, 5);
        AddCards(cards, Card.BeardCat, 4);
        AddCards(cards, Card.Cattermelon, 4);
        AddCards(cards, Card.HairyPotatoCat, 4);
        AddCards(cards, Card.RainbowRalphingCat, 4);
        AddCards(cards, Card.TacoCat, 4);

        // There are 6 defuse cards in total. Every player gets one when the cards are dealt,
        // the remaining ones (max 2) go into the deck.
        int extraDefuseCards = Math.Min(2, 6 - numberOfPlayers);
        AddCards(cards, Card.Defuse, extraDefuseCards);

        return new CardDeck(cards);
    }

    private static void AddCards(List<Card> cards, Card card, int amount)
    {
        for (int i = 0; i < amount; i++)
        {
            cards.Add(card);
        }
    }
}
