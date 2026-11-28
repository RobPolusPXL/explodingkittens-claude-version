using ExplodingKittens.Core.ActionAggregate;
using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.CardAggregate.Contracts;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.GameAggregate;

/// <inheritdoc cref="IGame"/>
internal class Game : IGame
{
    private readonly IActionFactory _actionFactory;

    /// <summary>
    /// Creates a new game. Does not deal cards or set first player; use <see cref="IGameFactory"/> for full setup.
    /// </summary>
    public Game(Guid id, IPlayer[] players, ICardDeck drawPile, Guid startingPlayerId, IActionFactory actionFactory)
    {
        Id = id;
        Players = players;
        DrawPile = drawPile;
        PlayerToPlayId = startingPlayerId;
        _actionFactory = actionFactory;
        DiscardPile = new List<Card>();
        PendingDraws = 1;
    }

    public Guid Id { get; }
    public IPlayer[] Players { get; }
    public Guid PlayerToPlayId { get; private set; }
    public IList<Card> DiscardPile { get; }
    public ICardDeck DrawPile { get; }
    public int PendingDraws { get; set; }
    public IAction? PendingAction { get; private set; }
    public bool HasEnded => Players.Count(p => !p.Eliminated) <= 1;

    public IPlayer GetPlayerById(Guid playerId)
    {
        IPlayer? player = Players.FirstOrDefault(p => p.Id == playerId);
        if (player is null)
        {
            throw new InvalidOperationException("This player is not part of the game.");
        }
        return player;
    }

    public void DrawCard(Guid playerId)
    {
        EnsureGameIsNotOver();
        EnsureItIsTheTurnOf(playerId);
        EnsureNoUnfinishedPendingAction();

        IPlayer player = GetPlayerById(playerId);
        if (player.HasExplodingKitten)
        {
            throw new InvalidOperationException("You must defuse the exploding kitten first (play a 'Defuse' action).");
        }
        if (PendingDraws <= 0)
        {
            throw new InvalidOperationException("You don't have to draw a card anymore.");
        }

        Card card = DrawPile.DrawTopCard();
        player.Hand.InsertCard(card);
        PendingDraws--;

        if (card == Card.ExplodingKitten)
        {
            if (player.Eliminated)
            {
                // No defuse card: the player explodes and the turn goes to the next player
                PendingDraws = 0;
                AdvanceTurn();
            }
            // Otherwise the player has to play a 'Defuse' action before the turn can continue
            return;
        }

        if (PendingDraws == 0)
        {
            AdvanceTurn();
        }
    }

    public void PlayAction(Guid playerId, IReadOnlyList<Card> cards, Guid? targetPlayerId, Card? targetCard, int? drawPileIndex)
    {
        EnsureGameIsNotOver();
        EnsureItIsTheTurnOf(playerId);
        EnsureNoUnfinishedPendingAction();

        IPlayer player = GetPlayerById(playerId);
        bool playsDefuse = cards.Contains(Card.Defuse);
        if (player.HasExplodingKitten && !playsDefuse)
        {
            throw new InvalidOperationException("You must defuse the exploding kitten first (play a 'Defuse' action).");
        }
        if (playsDefuse && !player.HasExplodingKitten)
        {
            throw new InvalidOperationException("A 'Defuse' card can only be played when you have drawn an exploding kitten.");
        }

        IAction action = _actionFactory.Create(this, playerId, cards, targetPlayerId, targetCard, drawPileIndex);

        foreach (Card card in cards)
        {
            player.Hand.PickSpecificCard(card);
            DiscardPile.Add(card);
        }

        PendingAction = action;
        TryExecute(action);
    }

    public void NopePendingAction(Guid playerId)
    {
        IAction pendingAction = GetUnfinishedPendingAction();
        if (!pendingAction.CanBeNoped)
        {
            throw new InvalidOperationException("This action cannot be noped.");
        }

        IPlayer player = GetPlayerById(playerId);
        if (!player.Hand.Cards.Contains(Card.Nope))
        {
            throw new InvalidOperationException("You don't have a 'Nope' card.");
        }

        pendingAction.Nope(playerId);
        player.Hand.PickSpecificCard(Card.Nope);
        DiscardPile.Add(Card.Nope);
    }

    public void ConfirmNotNopingPendingAction(Guid playerId)
    {
        if (PendingAction is null)
        {
            throw new InvalidOperationException("There is no pending action.");
        }
        if (PendingAction.IsExecuted)
        {
            return;
        }
        PendingAction.ConfirmNotNoping(playerId);
    }

    public void SelectCardToGiveAsAFavor(Guid playerId, Card card)
    {
        IAction pendingAction = GetUnfinishedPendingAction();
        bool isFavor = pendingAction is FavorAction || pendingAction.Cards.SequenceEqual([Card.Favor]);
        if (!isFavor)
        {
            throw new InvalidOperationException("The pending action is not a favor action.");
        }
        if (pendingAction.TargetPlayerId != playerId)
        {
            throw new InvalidOperationException("Only the target player of the 'Favor' can choose the card to give.");
        }
        if (pendingAction.TargetCard is not null)
        {
            throw new InvalidOperationException("A card has already been selected for this 'Favor'.");
        }

        pendingAction.TargetCard = card;
        TryExecute(pendingAction);
    }

    public void AdvanceTurn()
    {
        if (PendingDraws > 0)
        {
            throw new InvalidOperationException("The current player still has to draw a card.");
        }

        foreach (IPlayer player in Players)
        {
            player.FutureCards = new List<Card>();
        }

        int currentIndex = Array.FindIndex(Players, p => p.Id == PlayerToPlayId);
        for (int step = 1; step <= Players.Length; step++)
        {
            IPlayer candidate = Players[(currentIndex + step) % Players.Length];
            if (!candidate.Eliminated)
            {
                PlayerToPlayId = candidate.Id;
                break;
            }
        }
        PendingDraws = 1;
    }

    private static void TryExecute(IAction action)
    {
        if (action is ActionBase actionBase)
        {
            actionBase.TryExecute();
        }
    }

    private IAction GetUnfinishedPendingAction()
    {
        if (PendingAction is null || PendingAction.IsExecuted)
        {
            throw new InvalidOperationException("There is no pending action.");
        }
        return PendingAction;
    }

    private void EnsureGameIsNotOver()
    {
        if (HasEnded)
        {
            throw new InvalidOperationException("The game has ended.");
        }
    }

    private void EnsureItIsTheTurnOf(Guid playerId)
    {
        if (PlayerToPlayId != playerId)
        {
            throw new InvalidOperationException("It is not your turn.");
        }
    }

    private void EnsureNoUnfinishedPendingAction()
    {
        if (PendingAction is not null && !PendingAction.IsExecuted)
        {
            throw new InvalidOperationException("The pending action must be completed first.");
        }
    }
}
