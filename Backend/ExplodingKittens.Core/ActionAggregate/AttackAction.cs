using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>
/// Player can skip turn and the next player must draw twice as many cards as the current player did.
/// </summary>
internal class AttackAction : ActionBase
{
    public AttackAction(IGame game, Guid playerId) : base(game, playerId, [Card.Attack], true)
    {
    }

    protected override void Execute()
    {
        int pendingDrawsForNextPlayer = Game.PendingDraws == 1 ? 2 : Game.PendingDraws + 2;
        Game.PendingDraws = 0;
        Game.AdvanceTurn();
        Game.PendingDraws = pendingDrawsForNextPlayer;
    }
}
