using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.PlayerAggregate;

/// <inheritdoc cref="IPlayer"/>
internal class PlayerBase : IPlayer
{
    protected PlayerBase(Guid id, string name, DateOnly birthDate)
    {
        Id = id;
        Name = name;
        BirthDate = birthDate;
        Hand = new Hand();
        FutureCards = new List<Card>();
    }

    public Guid Id { get; }
    public string Name { get; }
    public DateOnly BirthDate { get; }
    public IHand Hand { get; }
    public bool HasExplodingKitten => Hand.Contains(Card.ExplodingKitten);
    public bool Eliminated => HasExplodingKitten && !Hand.Contains(Card.Defuse);
    public IReadOnlyList<Card> FutureCards { get; set; }
}
