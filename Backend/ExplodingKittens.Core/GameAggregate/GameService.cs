using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.ActionAggregate;
using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.GameAggregate;

/// <inheritdoc cref="IGameService"/>
internal class GameService : IGameService
{
    private readonly IGameRepository _gameRepository;

    public GameService(IGameRepository gameRepository)
    {
        _gameRepository = gameRepository;
    }

    public IGame GetGame(Guid gameId)
    {
        return _gameRepository.GetById(gameId);
    }

    public IGame PlayAction(Guid gameId, Guid playerId, IReadOnlyList<Card> cards, Guid? targetPlayerId, Card? targetCard, int? drawPileIndex)
    {
        IGame game = _gameRepository.GetById(gameId);
        EnsurePlayerHoldsCards(game, playerId, cards);
        game.PlayAction(playerId, cards, targetPlayerId, targetCard, drawPileIndex);
        LetComputerPlayersPlay(game);
        return game;
    }

    public IGame DrawCard(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.DrawCard(playerId);
        LetComputerPlayersPlay(game);
        return game;
    }

    public IGame NopePendingAction(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.NopePendingAction(playerId);
        LetComputerPlayersPlay(game);
        return game;
    }

    public IGame ConfirmNotNopingPendingAction(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.ConfirmNotNopingPendingAction(playerId);
        LetComputerPlayersPlay(game);
        return game;
    }

    public IGame SelectCardToGiveAsAFavor(Guid gameId, Guid playerId, Card card)
    {
        IGame game = _gameRepository.GetById(gameId);
        EnsurePlayerHoldsCards(game, playerId, [card]);
        game.SelectCardToGiveAsAFavor(playerId, card);
        LetComputerPlayersPlay(game);
        return game;
    }

    /// <summary>
    /// Lets the computer players react and play until a human player has to do something (or the game ends).
    /// </summary>
    internal static void LetComputerPlayersPlay(IGame game)
    {
        if (game.Players is null || !game.Players.OfType<ComputerPlayer>().Any())
        {
            return;
        }

        const int maxNumberOfMoves = 1000;
        for (int move = 0; move < maxNumberOfMoves && !game.HasEnded; move++)
        {
            IAction? pendingAction = game.PendingAction;
            if (pendingAction is not null && !pendingAction.IsExecuted)
            {
                ComputerPlayer? reactingComputer = FindComputerThatMustReact(game, pendingAction);
                if (reactingComputer is null)
                {
                    return; // waiting for a human player
                }
                try
                {
                    reactingComputer.ReactToPendingActionOfOtherPlayer(game);
                }
                catch (InvalidOperationException)
                {
                    game.ConfirmNotNopingPendingAction(reactingComputer.Id);
                }
                continue;
            }

            if (game.GetPlayerById(game.PlayerToPlayId) is not ComputerPlayer computerAtTurn)
            {
                return; // a human player is at turn
            }
            try
            {
                computerAtTurn.PlayActionOrDrawCard(game);
            }
            catch (InvalidOperationException)
            {
                // Fallback when the chosen move turns out to be invalid
                game.DrawCard(computerAtTurn.Id);
            }
        }
    }

    private static ComputerPlayer? FindComputerThatMustReact(IGame game, IAction pendingAction)
    {
        foreach (ComputerPlayer computer in game.Players.OfType<ComputerPlayer>().Where(c => !c.Eliminated))
        {
            if (pendingAction.PlayerNopeDecisions.TryGetValue(computer.Id, out NopeDecision decision)
                && decision == NopeDecision.NotDecided)
            {
                return computer;
            }
        }

        bool everybodyDecided = pendingAction.PlayerNopeDecisions.Values.All(d => d != NopeDecision.NotDecided);
        bool isFavor = pendingAction.Cards.SequenceEqual([Card.Favor]);
        if (isFavor && everybodyDecided && !pendingAction.IsNoped && pendingAction.TargetCard is null
            && pendingAction.TargetPlayerId is not null
            && game.GetPlayerById(pendingAction.TargetPlayerId.Value) is ComputerPlayer favorGiver)
        {
            return favorGiver;
        }
        return null;
    }

    /// <summary>
    /// Prevents a player from playing (or giving) cards that are not in their hand.
    /// </summary>
    private static void EnsurePlayerHoldsCards(IGame game, Guid playerId, IReadOnlyList<Card> cards)
    {
        IPlayer? player = game.Players?.FirstOrDefault(p => p.Id == playerId);
        if (player is null)
        {
            return;
        }
        foreach (Card card in cards.Distinct())
        {
            if (player.Hand.Cards.Count(c => c == card) < cards.Count(c => c == card))
            {
                throw new InvalidOperationException($"You don't have enough '{card}' cards in your hand.");
            }
        }
    }
}
