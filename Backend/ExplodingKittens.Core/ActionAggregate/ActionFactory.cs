using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <inheritdoc cref="IActionFactory"/>
internal class ActionFactory : IActionFactory
{
    public IAction Create(IGame game, Guid playerId, IReadOnlyList<Card> cards, Guid? targetPlayerId, Card? targetCard,
        int? drawPileIndex = null)
    {
        if (cards is null || cards.Count == 0)
        {
            throw new InvalidOperationException("At least one card must be provided.");
        }
        if (cards.Contains(Card.ExplodingKitten))
        {
            throw new InvalidOperationException("An exploding kitten card cannot be used to create an action.");
        }
        if (cards.Contains(Card.Nope))
        {
            throw new InvalidOperationException("A 'Nope' card cannot be used to create an action.");
        }

        bool containsCatCards = cards.Any(IsCatCard);
        bool containsActionCards = cards.Any(c => !IsCatCard(c));
        if (containsCatCards && containsActionCards)
        {
            throw new InvalidOperationException("Action cards and cat cards cannot be mixed.");
        }

        if (containsCatCards)
        {
            return CreateCatCardAction(game, playerId, cards, targetPlayerId, targetCard);
        }

        if (cards.Count > 1)
        {
            throw new InvalidOperationException("Only one action card can be played at a time.");
        }

        Card card = cards[0];
        switch (card)
        {
            case Card.Defuse:
                if (targetCard != Card.ExplodingKitten)
                {
                    throw new InvalidOperationException("To create a 'Defuse' action, the target card must be an exploding kitten.");
                }
                if (drawPileIndex is null)
                {
                    throw new InvalidOperationException("To create a 'Defuse' action, a draw pile index must be specified.");
                }
                return new DefuseAction(game, playerId, drawPileIndex.Value);
            case Card.Favor:
                if (targetPlayerId is null)
                {
                    throw new InvalidOperationException("A target player must be specified for a 'Favor' action.");
                }
                ValidateTargetPlayer(game, playerId, targetPlayerId.Value);
                return new FavorAction(game, playerId, targetPlayerId.Value);
            case Card.Attack:
                return new AttackAction(game, playerId);
            case Card.Skip:
                return new SkipAction(game, playerId);
            case Card.Shuffle:
                return new ShuffleAction(game, playerId);
            case Card.SeeTheFuture:
                return new SeeTheFutureAction(game, playerId);
            default:
                throw new InvalidOperationException($"The card '{card}' cannot be used to create an action.");
        }
    }

    private static IAction CreateCatCardAction(IGame game, Guid playerId, IReadOnlyList<Card> cards, Guid? targetPlayerId, Card? targetCard)
    {
        if (cards.Distinct().Count() > 1)
        {
            throw new InvalidOperationException("Different cat cards are not allowed.");
        }
        if (cards.Count != 2 && cards.Count != 3)
        {
            throw new InvalidOperationException("Cat cards must be played in pairs or in sets of three.");
        }
        if (targetPlayerId is null)
        {
            throw new InvalidOperationException("When multiple cat cards are played, a target player must be specified.");
        }
        ValidateTargetPlayer(game, playerId, targetPlayerId.Value);

        if (cards.Count == 2)
        {
            return new StealRandomCardAction(game, playerId, cards, targetPlayerId.Value);
        }
        if (targetCard is null)
        {
            throw new InvalidOperationException("When three cat cards are played, a target card must be specified.");
        }
        return new StealSpecificCardAction(game, playerId, cards, targetCard.Value, targetPlayerId.Value);
    }

    private static void ValidateTargetPlayer(IGame game, Guid playerId, Guid targetPlayerId)
    {
        if (targetPlayerId == playerId)
        {
            throw new InvalidOperationException("You cannot target yourself.");
        }
        IPlayer? targetPlayer = game.Players.FirstOrDefault(p => p.Id == targetPlayerId);
        if (targetPlayer is null || targetPlayer.Eliminated)
        {
            throw new InvalidOperationException("The target player is not (or no longer) playing in this game.");
        }
    }

    private static bool IsCatCard(Card card) => (int)card >= 100;
}
