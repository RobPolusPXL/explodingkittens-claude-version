using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <summary>
/// Defuse an Exploding Kitten: place it back in the draw pile at the chosen index.
/// The turn is over after playing this card
/// </summary>
internal class DefuseAction : ActionBase
{
    public DefuseAction(IGame game, Guid playerId, int drawPileIndex)
        : base(game, playerId, [Card.Defuse], false, Card.ExplodingKitten, null, drawPileIndex)
    {
    }

    protected override void Execute()
    {
        Card? explodingKitten = Player.Hand.PickSpecificCard(Card.ExplodingKitten);
        if (explodingKitten is null)
        {
            throw new InvalidOperationException("There is no exploding kitten to defuse.");
        }
        Game.DrawPile.InsertCard(Card.ExplodingKitten, DrawPileIndex ?? 0);

        if (Game.PendingDraws <= 0)
        {
            Game.PendingDraws = 0;
            Game.AdvanceTurn();
        }
    }
}
