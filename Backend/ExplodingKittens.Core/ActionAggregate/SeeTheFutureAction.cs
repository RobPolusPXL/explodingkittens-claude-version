using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>Privately view the top 3 cards of the draw pile.</summary>
internal class SeeTheFutureAction : ActionBase
{
    public SeeTheFutureAction(IGame game, Guid playerId) : base(game, playerId, [Card.SeeTheFuture], true)
    {
    }

    protected override void Execute()
    {
        Player.FutureCards = Game.DrawPile.PeekTopCards(3).ToList();
    }
}
