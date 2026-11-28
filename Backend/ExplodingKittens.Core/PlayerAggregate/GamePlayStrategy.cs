using ExplodingKittens.Core.ActionAggregate;
using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.PlayerAggregate;

/// <summary>
/// A simple strategy for computer players: defuse when needed, avoid a known exploding kitten,
/// sometimes play an action card or a cat pair, and otherwise draw a card.
/// </summary>
internal class GamePlayStrategy : IGamePlayStrategy
{
    public void ReactToPendingActionOfOtherPlayer(Guid playerId, IGame game)
    {
        IAction? action = game.PendingAction;
        if (action is null || action.IsExecuted)
        {
            return;
        }

        // A 'Favor' aimed at this player: choose the card to give once everybody has decided on noping
        bool isFavor = action.Cards.SequenceEqual([Card.Favor]);
        bool everybodyDecided = action.PlayerNopeDecisions.Values.All(d => d != NopeDecision.NotDecided);
        if (isFavor && everybodyDecided && !action.IsNoped && action.TargetPlayerId == playerId && action.TargetCard is null)
        {
            game.SelectCardToGiveAsAFavor(playerId, ChooseCardToGive(game.GetPlayerById(playerId)));
            return;
        }

        if (!action.PlayerNopeDecisions.TryGetValue(playerId, out NopeDecision decision) || decision != NopeDecision.NotDecided)
        {
            return;
        }

        if (action.IsNoped)
        {
            ReactToThePendingActionBeingNoped(playerId, game);
            return;
        }

        IPlayer player = game.GetPlayerById(playerId);
        bool actionHurtsMe = action.TargetPlayerId == playerId
                             || (action.Cards.Contains(Card.Attack) && IsNextPlayer(game, playerId));
        if (actionHurtsMe && player.Hand.Contains(Card.Nope) && Random.Shared.NextDouble() < 0.6)
        {
            game.NopePendingAction(playerId);
        }
        else
        {
            game.ConfirmNotNopingPendingAction(playerId);
        }
    }

    public void PlayActionOrDrawCard(Guid playerId, IGame game)
    {
        IPlayer player = game.GetPlayerById(playerId);
        IHand hand = player.Hand;

        if (player.HasExplodingKitten)
        {
            int position = Random.Shared.Next(0, game.DrawPile.CardCount + 1);
            game.PlayAction(playerId, [Card.Defuse], null, Card.ExplodingKitten, position);
            return;
        }

        // An exploding kitten on top of the draw pile (seen with 'See the future'): try to avoid it
        bool kittenOnTop = player.FutureCards.Count > 0 && player.FutureCards[0] == Card.ExplodingKitten;
        if (kittenOnTop)
        {
            Card? escape = new[] { Card.Skip, Card.Attack, Card.Shuffle }.Cast<Card?>().FirstOrDefault(c => hand.Contains(c!.Value));
            if (escape is not null)
            {
                game.PlayAction(playerId, [escape.Value], null, null, null);
                return;
            }
        }

        // Attacked: try to pass the extra draws on
        if (game.PendingDraws > 1 && Random.Shared.NextDouble() < 0.7)
        {
            Card? counter = new[] { Card.Attack, Card.Skip }.Cast<Card?>().FirstOrDefault(c => hand.Contains(c!.Value));
            if (counter is not null)
            {
                game.PlayAction(playerId, [counter.Value], null, null, null);
                return;
            }
        }

        if (hand.Contains(Card.SeeTheFuture) && player.FutureCards.Count == 0 && Random.Shared.NextDouble() < 0.3)
        {
            game.PlayAction(playerId, [Card.SeeTheFuture], null, null, null);
            return;
        }

        IPlayer? opponent = PickOpponentWithCards(game, playerId);
        if (opponent is not null)
        {
            Card? catPair = hand.Cards.Where(c => (int)c >= 100)
                .GroupBy(c => c).Where(g => g.Count() >= 2).Select(g => (Card?)g.Key).FirstOrDefault();
            if (catPair is not null && Random.Shared.NextDouble() < 0.4)
            {
                game.PlayAction(playerId, [catPair.Value, catPair.Value], opponent.Id, null, null);
                return;
            }
            if (hand.Contains(Card.Favor) && Random.Shared.NextDouble() < 0.3)
            {
                game.PlayAction(playerId, [Card.Favor], opponent.Id, null, null);
                return;
            }
        }

        game.DrawCard(playerId);
    }

    public void ReactToThePendingActionBeingNoped(Guid playerId, IGame game)
    {
        IAction? action = game.PendingAction;
        if (action is null || action.IsExecuted)
        {
            return;
        }

        // Only the player whose action was noped bothers to nope back
        IPlayer player = game.GetPlayerById(playerId);
        if (action.PlayerId == playerId && player.Hand.Contains(Card.Nope) && Random.Shared.NextDouble() < 0.5)
        {
            game.NopePendingAction(playerId);
        }
        else
        {
            game.ConfirmNotNopingPendingAction(playerId);
        }
    }

    private static Card ChooseCardToGive(IPlayer player)
    {
        // Give away the least useful card: cat cards first, never a defuse unless there is no other choice
        IReadOnlyList<Card> cards = player.Hand.Cards;
        Card? cat = cards.Where(c => (int)c >= 100).Cast<Card?>().FirstOrDefault();
        if (cat is not null)
        {
            return cat.Value;
        }
        Card? notDefuse = cards.Where(c => c != Card.Defuse).Cast<Card?>().FirstOrDefault();
        return notDefuse ?? cards[0];
    }

    private static IPlayer? PickOpponentWithCards(IGame game, Guid playerId)
    {
        List<IPlayer> opponents = game.Players
            .Where(p => p.Id != playerId && !p.Eliminated && p.Hand.Cards.Count > 0)
            .ToList();
        return opponents.Count == 0 ? null : opponents[Random.Shared.Next(opponents.Count)];
    }

    private static bool IsNextPlayer(IGame game, Guid playerId)
    {
        int currentIndex = Array.FindIndex(game.Players, p => p.Id == game.PlayerToPlayId);
        for (int step = 1; step < game.Players.Length; step++)
        {
            IPlayer candidate = game.Players[(currentIndex + step) % game.Players.Length];
            if (!candidate.Eliminated)
            {
                return candidate.Id == playerId;
            }
        }
        return false;
    }
}
