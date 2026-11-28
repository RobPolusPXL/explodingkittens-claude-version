using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>End your turn without drawing a card.</summary>
internal class SkipAction : ActionBase
{
    public SkipAction(IGame game, Guid playerId) : base(game, playerId, [Card.Skip], true)
    {
    }

    protected override void Execute()
    {
        // A skip only cancels one draw (after an attack the player still has to draw once more)
        Game.PendingDraws--;
        if (Game.PendingDraws <= 0)
        {
            Game.PendingDraws = 0;
            Game.AdvanceTurn();
        }
    }
}
