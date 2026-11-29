using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>Target player gives you a card of their choice. Target chooses which card to give.</summary>
internal class FavorAction : ActionBase
{
    public FavorAction(IGame game, Guid playerId, Guid targetPlayerId)
        : base(game, playerId, [Card.Favor], true, null, targetPlayerId, null)
    {
    }

    // The target player first has to choose which card to give.
    // A target without cards has nothing to give: then the favor simply does nothing.
    protected override bool IsReadyToExecute => TargetCard is not null || TargetPlayer.Hand.Cards.Count == 0;

    protected override void Execute()
    {
        Card? givenCard = TargetPlayer.Hand.PickSpecificCard(TargetCard!.Value);
        if (givenCard is not null)
        {
            Player.Hand.InsertCard(givenCard.Value);
        }
    }
}
