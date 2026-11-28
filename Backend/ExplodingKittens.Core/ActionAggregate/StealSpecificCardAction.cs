using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>Three identical cat cards: name a card and take it from the target player (if they have it).</summary>
internal class StealSpecificCardAction : ActionBase
{
    public StealSpecificCardAction(IGame game, Guid playerId, IReadOnlyList<Card> cards, Card targetCard, Guid targetPlayerId)
        : base(game, playerId, cards, true, targetCard, targetPlayerId, null)
    {
    }

    protected override void Execute()
    {
        Card? stolenCard = TargetPlayer.Hand.PickSpecificCard(TargetCard!.Value);
        if (stolenCard is not null)
        {
            Player.Hand.InsertCard(stolenCard.Value);
        }
    }
}
