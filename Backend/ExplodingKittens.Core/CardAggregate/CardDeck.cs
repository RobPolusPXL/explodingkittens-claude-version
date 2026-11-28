using ExplodingKittens.Core.CardAggregate.Contracts;

namespace ExplodingKittens.Core.CardAggregate;

/// <inheritdoc cref="ICardDeck"/>
internal class CardDeck : ICardDeck
{
    // Index 0 is the top of the deck
    private readonly List<Card> _cards;

    /// <summary>
    /// Creates the deck
    /// </summary>
    /// <param name="cards">The first card is the card on top, the last card is the bottom card</param>
    public CardDeck(IList<Card> cards)
    {
        _cards = new List<Card>(cards);
    }

    public int CardCount => _cards.Count;

    public void InsertCard(Card card, int positionFromTop = 0)
    {
        int position = Math.Clamp(positionFromTop, 0, _cards.Count);
        _cards.Insert(position, card);
    }

    public void Shuffle()
    {
        // Fisher-Yates shuffle
        for (int i = _cards.Count - 1; i > 0; i--)
        {
            int j = Random.Shared.Next(i + 1);
            (_cards[i], _cards[j]) = (_cards[j], _cards[i]);
        }
    }

    public Card DrawTopCard()
    {
        if (_cards.Count == 0)
        {
            throw new InvalidOperationException("The draw pile is empty.");
        }
        Card topCard = _cards[0];
        _cards.RemoveAt(0);
        return topCard;
    }

    public IReadOnlyList<Card> PeekTopCards(int numberOfCards)
    {
        int count = Math.Clamp(numberOfCards, 0, _cards.Count);
        return _cards.Take(count).ToList();
    }
}
