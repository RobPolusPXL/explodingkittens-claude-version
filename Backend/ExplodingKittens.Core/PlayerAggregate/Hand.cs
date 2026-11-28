using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.PlayerAggregate;

/// <inheritdoc cref="IHand"/>
internal class Hand : IHand
{
    private readonly List<Card> _cards = new();

    public IReadOnlyList<Card> Cards => _cards;

    public void InsertCard(Card card)
    {
        // Keep the cards sorted on their enum value
        int index = _cards.FindIndex(c => (int)c > (int)card);
        if (index < 0)
        {
            _cards.Add(card);
        }
        else
        {
            _cards.Insert(index, card);
        }
    }

    public bool Contains(Card card) => _cards.Contains(card);

    public Card? PickSpecificCard(Card card)
    {
        if (!_cards.Remove(card))
        {
            return null;
        }
        return card;
    }

    public Card? PickRandomCard()
    {
        if (_cards.Count == 0)
        {
            return null;
        }
        int index = Random.Shared.Next(_cards.Count);
        Card card = _cards[index];
        _cards.RemoveAt(index);
        return card;
    }
}
