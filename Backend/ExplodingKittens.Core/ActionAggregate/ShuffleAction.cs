using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>Shuffle the draw pile.</summary>
internal class ShuffleAction : ActionBase
{
    public ShuffleAction(IGame game, Guid playerId) : base(game, playerId, [Card.Shuffle], true)
    {
    }

    protected override void Execute()
    {
        Game.DrawPile.Shuffle();
    }
}
