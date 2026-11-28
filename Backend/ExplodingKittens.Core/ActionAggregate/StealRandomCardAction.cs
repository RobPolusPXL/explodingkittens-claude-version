using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>Two identical cat cards: steal a random card from the target player.</summary>
internal class StealRandomCardAction : ActionBase
{
    public StealRandomCardAction(IGame game, Guid playerId, IReadOnlyList<Card> cards, Guid targetPlayerId)
        : base(game, playerId, cards, true, null, targetPlayerId, null)
    {
    }

    protected override void Execute()
    {
        Card? stolenCard = TargetPlayer.Hand.PickRandomCard();
        if (stolenCard is not null)
        {
            Player.Hand.InsertCard(stolenCard.Value);
        }
    }
}
